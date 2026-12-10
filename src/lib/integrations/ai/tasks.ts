/**
 * Pure routing, quota and error-classification rules for the AI orchestrator. No I/O here, so every decision is
 * unit-tested. The orchestrator (orchestrator.ts) feeds these functions real usage numbers and provider responses.
 */
import { createHash } from "node:crypto";

export type AiProvider = "groq" | "gemini";
export type ResearchProvider = "tavily";
export type AnyProvider = AiProvider | ResearchProvider;
export type Priority = "critical" | "high" | "normal" | "low";
export type Tier = "light" | "heavy";

export type TaskSpec = {
  /** Providers in order of preference. The first connected, unblocked, within-budget one runs; the others are fallbacks. */
  prefer: AiProvider[];
  tier: Tier;
  maxTokens: number;
  /** How long an identical request's answer stays reusable. 0 = never cached. */
  ttlHours: number;
  module: string;
  json?: boolean;
};

const G: AiProvider[] = ["groq", "gemini"];
const M: AiProvider[] = ["gemini", "groq"];

/** Groq: high-volume, short, structured work. Gemini: reasoning, long-form and analysis. */
export const tasks = {
  // --- Groq: fast, bulk ---
  "keyword.classify": { prefer: G, tier: "light", maxTokens: 2500, ttlHours: 24 * 30, module: "keywords", json: true },
  "keyword.intent": { prefer: G, tier: "light", maxTokens: 2000, ttlHours: 24 * 30, module: "keywords", json: true },
  "keyword.cluster": { prefer: G, tier: "light", maxTokens: 3000, ttlHours: 24 * 14, module: "keywords", json: true },
  "keyword.dedupe": { prefer: G, tier: "light", maxTokens: 2000, ttlHours: 24 * 14, module: "keywords", json: true },
  "meta.suggest": { prefer: G, tier: "heavy", maxTokens: 800, ttlHours: 24 * 7, module: "on-page", json: true },
  "content.outline": { prefer: G, tier: "heavy", maxTokens: 2500, ttlHours: 24 * 7, module: "content", json: true },
  "content.short": { prefer: G, tier: "heavy", maxTokens: 2500, ttlHours: 0, module: "content" },
  "seo.issue_classify": { prefer: G, tier: "light", maxTokens: 2500, ttlHours: 24 * 3, module: "technical", json: true },
  "link.anchor": { prefer: G, tier: "light", maxTokens: 1500, ttlHours: 24 * 14, module: "links", json: true },
  "page.basic": { prefer: G, tier: "light", maxTokens: 2500, ttlHours: 24 * 3, module: "on-page", json: true },
  "data.transform": { prefer: G, tier: "light", maxTokens: 3000, ttlHours: 24, module: "data", json: true },
  "blog.topics": { prefer: G, tier: "heavy", maxTokens: 3500, ttlHours: 12, module: "blog", json: true },
  // --- Gemini: reasoning and long-form ---
  "blog.research": { prefer: M, tier: "heavy", maxTokens: 4000, ttlHours: 24 * 3, module: "blog", json: true },
  "blog.factcheck": { prefer: M, tier: "heavy", maxTokens: 2500, ttlHours: 0, module: "blog", json: true },
  "keyword.strategy": { prefer: M, tier: "heavy", maxTokens: 4000, ttlHours: 24 * 3, module: "keywords", json: true },
  "intent.analysis": { prefer: M, tier: "heavy", maxTokens: 3000, ttlHours: 24 * 14, module: "keywords", json: true },
  "content.gap": { prefer: M, tier: "heavy", maxTokens: 4000, ttlHours: 24 * 3, module: "content", json: true },
  "content.brief": { prefer: M, tier: "heavy", maxTokens: 4000, ttlHours: 24 * 7, module: "content", json: true },
  "content.longform": { prefer: M, tier: "heavy", maxTokens: 8000, ttlHours: 0, module: "content", json: true },
  "content.improve": { prefer: M, tier: "heavy", maxTokens: 8000, ttlHours: 0, module: "content", json: true },
  "topical.authority": { prefer: M, tier: "heavy", maxTokens: 4000, ttlHours: 24 * 7, module: "content", json: true },
  "semantic.analysis": { prefer: M, tier: "heavy", maxTokens: 3000, ttlHours: 24 * 7, module: "on-page", json: true },
  "competitor.compare": { prefer: M, tier: "heavy", maxTokens: 4000, ttlHours: 24 * 7, module: "competitors", json: true },
  "technical.recommend": { prefer: M, tier: "heavy", maxTokens: 3000, ttlHours: 24 * 3, module: "technical", json: true },
  "content.quality": { prefer: M, tier: "heavy", maxTokens: 2500, ttlHours: 0, module: "content", json: true },
  "report.final": { prefer: M, tier: "heavy", maxTokens: 3000, ttlHours: 0, module: "reports" },
  "analysis.general": { prefer: M, tier: "heavy", maxTokens: 3000, ttlHours: 24, module: "general", json: true },
} satisfies Record<string, TaskSpec>;

export type TaskType = keyof typeof tasks;
export const taskTypes = Object.keys(tasks) as TaskType[];
export const isTask = (v: string): v is TaskType => v in tasks;

/** Existing call sites pass a `purpose`; this maps each onto a routed task so they gain routing, fallback and quota control. */
const purposeMap: Record<string, TaskType> = {
  keyword_discovery: "keyword.strategy",
  keyword_clustering: "keyword.cluster",
  keyword_map: "keyword.classify",
  content_updates: "technical.recommend",
  seo_fix: "meta.suggest",
  quality_audit: "content.quality",
  content_outline: "content.outline",
  content_article: "content.longform",
  outline: "content.outline",
  article_writing: "content.longform",
  topic_planning: "content.gap",
  keyword_page_mapping: "keyword.classify",
};
const roleDefault: Record<string, TaskType> = { research: "analysis.general", writing: "content.longform", audit: "seo.issue_classify" };

export function taskFor(purpose: string | undefined, role: string): TaskType {
  if (purpose && isTask(purpose)) return purpose;
  if (purpose && purposeMap[purpose]) return purposeMap[purpose];
  return roleDefault[role] ?? "analysis.general";
}

// ---------------------------------------------------------------- model selection

const GEMINI_NOT_TEXT = /embedding|imagen|veo|tts|aqa|vision|image|live|audio|robotics|computer|learnlm|gemma|native/i;
const lists = {
  groq: { light: ["llama-3.1-8b-instant", "openai/gpt-oss-20b", "llama-3.3-70b-versatile"], heavy: ["llama-3.3-70b-versatile", "openai/gpt-oss-120b", "openai/gpt-oss-20b", "llama-3.1-8b-instant"] },
  gemini: { light: ["gemini-2.5-flash-lite", "gemini-flash-lite-latest", "gemini-2.0-flash-lite", "gemini-2.5-flash", "gemini-flash-latest"], heavy: ["gemini-2.5-flash", "gemini-flash-latest", "gemini-2.0-flash", "gemini-2.5-flash-lite", "gemini-flash-lite-latest"] },
};

/**
 * Picks a model that is present in the provider's own live model list (stored when the key was tested). Returns null
 * when no list is known, so the orchestrator reports "run the connection test" instead of guessing a model name.
 * Pro-tier models are never auto-selected: they are generally not on the free tier.
 */
export function pickModel(provider: AiProvider, tier: Tier, live: string[], override?: string | null): string | null {
  if (override && (!live.length || live.includes(override))) return override;
  if (!live.length) return null;
  const usable = provider === "gemini" ? live.filter((m) => /^gemini-/.test(m) && !GEMINI_NOT_TEXT.test(m) && !/-pro/.test(m)) : live;
  for (const m of lists[provider][tier]) if (usable.includes(m)) return m;
  if (provider === "gemini") return usable.find((m) => /flash/.test(m) && !/preview|exp/.test(m)) ?? null;
  // Groq's list is already limited to chat models; if none of the preferred ones exist, use what the account actually offers.
  return usable.find((m) => /llama|gpt-oss|qwen|kimi/i.test(m)) ?? usable[0] ?? null;
}

// ---------------------------------------------------------------- budgets

export type Budget = { dailyRequests: number | null; monthlyRequests: number | null; dailyTokens: number | null; monthlyTokens: number | null; dailyCredits: number | null; monthlyCredits: number | null };
export type Budgets = Record<AnyProvider, Budget>;

/**
 * Conservative INTERNAL budgets. These are not the providers' advertised limits (which change); they are caps this app
 * stays well below so free-tier accounts are never driven to exhaustion. Administrators can change them.
 */
export const defaultBudgets: Budgets = {
  groq: { dailyRequests: 300, monthlyRequests: 6000, dailyTokens: 150_000, monthlyTokens: 3_000_000, dailyCredits: null, monthlyCredits: null },
  gemini: { dailyRequests: 150, monthlyRequests: 3000, dailyTokens: 300_000, monthlyTokens: 6_000_000, dailyCredits: null, monthlyCredits: null },
  tavily: { dailyRequests: null, monthlyRequests: null, dailyTokens: null, monthlyTokens: null, dailyCredits: 25, monthlyCredits: 500 },
};

/** Share of each budget a request of this priority may consume. The remainder is reserved for more important work. */
export const priorityShare: Record<Priority, number> = { critical: 1, high: 0.9, normal: 0.8, low: 0.6 };

export type Usage = { dayRequests: number; monthRequests: number; dayTokens: number; monthTokens: number; dayCredits: number; monthCredits: number };
export type Need = { tokens: number; credits: number };
export type Decision = { ok: true } | { ok: false; scope: "daily" | "monthly"; metric: "requests" | "tokens" | "credits"; limit: number; used: number; retryAt: Date; reason: string };

export const nextUtcMidnight = (now: Date) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
export const nextUtcMonth = (now: Date) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));

export function quotaDecision(provider: AnyProvider, b: Budget, u: Usage, need: Need, priority: Priority, now = new Date()): Decision {
  const share = priorityShare[priority];
  const checks: { scope: "daily" | "monthly"; metric: "requests" | "tokens" | "credits"; limit: number | null; used: number; add: number }[] = [
    { scope: "daily", metric: "requests", limit: b.dailyRequests, used: u.dayRequests, add: 1 },
    { scope: "monthly", metric: "requests", limit: b.monthlyRequests, used: u.monthRequests, add: 1 },
    { scope: "daily", metric: "tokens", limit: b.dailyTokens, used: u.dayTokens, add: need.tokens },
    { scope: "monthly", metric: "tokens", limit: b.monthlyTokens, used: u.monthTokens, add: need.tokens },
    { scope: "daily", metric: "credits", limit: b.dailyCredits, used: u.dayCredits, add: need.credits },
    { scope: "monthly", metric: "credits", limit: b.monthlyCredits, used: u.monthCredits, add: need.credits },
  ];
  for (const c of checks) {
    if (c.limit == null) continue;
    const cap = Math.floor(c.limit * share);
    if (c.used + c.add > cap) {
      const pct = Math.round(share * 100);
      return {
        ok: false,
        scope: c.scope,
        metric: c.metric,
        limit: cap,
        used: c.used,
        retryAt: c.scope === "daily" ? nextUtcMidnight(now) : nextUtcMonth(now),
        reason: `${provider} ${c.scope} ${c.metric} budget reached (${Math.round(c.used)} used of ${cap}${share < 1 ? `, ${pct}% of the ${c.limit} internal budget for ${priority}-priority work` : ""}).`,
      };
    }
  }
  return { ok: true };
}

// ---------------------------------------------------------------- errors

export type ErrorKind = "rate_limit" | "daily_quota" | "transient" | "timeout" | "network" | "auth" | "bad_request" | "not_found" | "invalid_output";

/** Decides how a failed call should be handled from the HTTP status and the provider's own message. */
export function classifyError(status: number | null, message: string, isTimeout = false): ErrorKind {
  const m = message.toLowerCase();
  if (isTimeout) return "timeout";
  if (status == null) return "network";
  if (status === 429) return /per day|tokens per day|\btpd\b|\brpd\b|daily|perday|quota exceeded for|free tier.*exceeded|check your plan and billing/.test(m) ? "daily_quota" : "rate_limit";
  if (status === 401 || status === 403) return "auth";
  if (status === 404) return "not_found";
  if (status === 408 || status === 425 || status >= 500) return "transient";
  if (status === 400 && /api key not valid|invalid api key/.test(m)) return "auth";
  if (status === 400 && /model|not found|decommission/.test(m)) return "not_found";
  return "bad_request";
}

/** Only these are worth retrying against the same provider (after a wait). */
export const retryable = (k: ErrorKind) => k === "rate_limit" || k === "transient" || k === "timeout" || k === "network";

/** Exponential backoff with a hard cap, honouring a provider-supplied Retry-After. A null result means "do not wait here: fall back". */
export function backoffMs(attempt: number, retryAfterMs: number | null, capMs = 8000, jitter = 0.2, rnd: () => number = Math.random): number | null {
  if (retryAfterMs != null && retryAfterMs > capMs) return null;
  const base = retryAfterMs ?? 1000 * 2 ** attempt;
  return Math.min(capMs, Math.round(base * (1 + jitter * rnd())));
}

/** Parses durations like "2m59.56s", "7.66s", "1h2m" (Groq rate-limit headers) into milliseconds. */
export function parseDuration(v: string | undefined | null): number | null {
  if (!v) return null;
  let ms = 0, found = false;
  for (const m of v.matchAll(/([\d.]+)\s*(ms|h|m|s)/g)) {
    found = true;
    const n = Number(m[1]);
    ms += m[2] === "ms" ? n : m[2] === "h" ? n * 3_600_000 : m[2] === "m" ? n * 60_000 : n * 1000;
  }
  return found ? Math.round(ms) : /^\d+(\.\d+)?$/.test(v) ? Math.round(Number(v) * 1000) : null;
}

// ---------------------------------------------------------------- cache & estimation

export const cacheKey = (task: string, system: string | undefined, prompt: string, json: boolean) => createHash("sha256").update(`${task}\u0000${system ?? ""}\u0000${json ? 1 : 0}\u0000${prompt}`).digest("hex");

/** Rough request size (≈ 4 characters per token). Only used for budget pre-checks, never reported as usage. */
export const estimateTokens = (prompt: string, system: string | undefined, maxOut: number) => Math.ceil(((system?.length ?? 0) + prompt.length) / 4) + Math.round(maxOut * 0.5);

// ---------------------------------------------------------------- JSON

/** Extracts JSON from a model reply that may be wrapped in a code fence or surrounded by prose. Throws when none is found. */
export function parseJson<T>(text: string): T {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const a = cleaned.indexOf("{"), b = cleaned.lastIndexOf("}");
    const a2 = cleaned.indexOf("["), b2 = cleaned.lastIndexOf("]");
    const useArr = a2 !== -1 && (a === -1 || a2 < a);
    return JSON.parse(useArr ? cleaned.slice(a2, b2 + 1) : cleaned.slice(a, b + 1)) as T;
  }
}
