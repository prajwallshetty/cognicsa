import "server-only";
import { db } from "@/lib/prisma";
import { getSecret } from "@/lib/credentials";
import { gate, noteFailure, noteSuccess, tavilyCostEstimate, type Limits } from "./quota";
import { backoffMs, cacheKey, classifyError, nextUtcMidnight, retryable, type Priority } from "./tasks";
import { QuotaDeferred, AllProvidersFailed } from "./orchestrator";

const BASE = () => (process.env.TAVILY_BASE_URL || "https://api.tavily.com").replace(/\/$/, "");
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export type Source = { title: string; url: string; snippet: string; retrievedAt: string; publishedAt?: string | null };
export type SearchOpts = { depth?: "basic" | "advanced"; max?: number; module?: string; priority?: Priority; fresh?: boolean; ttlHours?: number; topic?: "general" | "news"; /** Characters of each result kept (default 700). */ chars?: number };
export type SearchResult = { sources: Source[]; cached: boolean; credits: number | null; creditsEstimated: boolean };

class TavilyError extends Error { constructor(m: string, readonly status: number | null, readonly retryAfterMs: number | null, readonly timeout = false) { super(m); } }

async function call(path: string, key: string, init: RequestInit & { timeoutMs?: number } = {}) {
  let res: Response;
  try {
    res = await fetch(`${BASE()}${path}`, { ...init, headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...(init.headers ?? {}) }, signal: AbortSignal.timeout(init.timeoutMs ?? 45_000) });
  } catch (e) {
    throw new TavilyError(e instanceof Error ? e.message : String(e), null, null, e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError"));
  }
  const text = await res.text();
  let j: Record<string, any> = {}; // eslint-disable-line @typescript-eslint/no-explicit-any
  try { j = JSON.parse(text); } catch {}
  if (!res.ok) {
    const ra = Number(res.headers.get("retry-after"));
    throw new TavilyError(`HTTP ${res.status}: ${j.detail?.error ?? j.error ?? j.message ?? text.slice(0, 160)}`, res.status, Number.isFinite(ra) && ra > 0 ? ra * 1000 : null);
  }
  return j;
}

/**
 * Web research through Tavily: source discovery, not a keyword-volume provider. "basic" depth (1 credit) is the default;
 * "advanced" (2 credits) is opt-in. Answers are cached so the same question never spends credits twice within the TTL.
 */
export async function tavilySearch(query: string, o: SearchOpts = {}): Promise<SearchResult> {
  const depth = o.depth ?? "basic";
  const task = `research.search.${depth}`;
  const mod = o.module ?? "research";
  const ttl = o.ttlHours ?? 24 * 7;
  const key = cacheKey(task, undefined, `${o.topic ?? "general"}|${o.max ?? 5}|${o.chars ? `${o.chars}|` : ""}${query.trim().toLowerCase()}`, true);
  if (ttl > 0 && !o.fresh) {
    const hit = await db().aiCache.findUnique({ where: { key } });
    if (hit && hit.expiresAt > new Date()) {
      await db().aiCache.update({ where: { key }, data: { hits: { increment: 1 } } });
      await db().aiUsage.create({ data: { provider: "tavily", model: depth, purpose: task, taskType: task,  module: mod, status: "CACHED", inputTokens: 0, outputTokens: 0 } });
      return { sources: JSON.parse(hit.response) as Source[], cached: true, credits: 0, creditsEstimated: false };
    }
  }
  const apiKey = await getSecret("tavily");
  if (!apiKey) throw new Error("Tavily is not connected.");
  const cost = tavilyCostEstimate(task);
  const g = await gate("tavily", { tokens: 0, credits: cost }, o.priority ?? "normal");
  if (!g.ok) throw new QuotaDeferred(g.reason, "tavily", g.retryAt);

  let lastErr = "";
  for (let attempt = 0; attempt < 3; attempt++) {
    const t0 = Date.now();
    try {
      const j = await call("/search", apiKey, { method: "POST", body: JSON.stringify({ query, max_results: o.max ?? 5, search_depth: depth, topic: o.topic ?? "general", include_answer: false, include_usage: true }) });
      const retrievedAt = new Date().toISOString();
      const sources: Source[] = ((j.results ?? []) as { title?: string; url?: string; content?: string; published_date?: string }[]).filter((r) => r.url).map((r) => ({ title: r.title ?? r.url!, url: r.url!, snippet: (r.content ?? "").slice(0, o.chars ?? 700), retrievedAt, ...(r.published_date ? { publishedAt: r.published_date } : {}) }));
      const reported = typeof j.usage?.credits === "number" ? (j.usage.credits as number) : null;
      await db().aiUsage.create({ data: { provider: "tavily", model: depth, purpose: task, taskType: task,  module: mod, status: "OK", inputTokens: 0, outputTokens: 0, credits: reported ?? undefined, latencyMs: Date.now() - t0 } });
      await noteSuccess("tavily");
      if (ttl > 0) {
        const expiresAt = new Date(Date.now() + ttl * 3_600_000);
        await db().aiCache.upsert({ where: { key }, create: { key, taskType: task, provider: "tavily", model: depth, response: JSON.stringify(sources), expiresAt }, update: { response: JSON.stringify(sources), expiresAt, createdAt: new Date(), hits: 0 } });
      }
      return { sources, cached: false, credits: reported ?? cost, creditsEstimated: reported == null };
    } catch (e) {
      const te = e instanceof TavilyError ? e : new TavilyError(String(e), null, null);
      lastErr = te.message;
      const kind = classifyError(te.status, te.message, te.timeout);
      await db().aiUsage.create({ data: { provider: "tavily", model: depth, purpose: task, taskType: task,  module: mod, status: kind === "rate_limit" || kind === "daily_quota" ? "RATE_LIMITED" : "ERROR", inputTokens: 0, outputTokens: 0, error: `${kind}: ${te.message}`.slice(0, 400), httpStatus: te.status ?? undefined, latencyMs: Date.now() - t0 } });
      if (kind === "daily_quota" || (te.status === 432 || te.status === 433)) { // Tavily plan / usage limit
        const until = nextUtcMidnight(new Date());
        await noteFailure("tavily", te.message, "RATE_LIMITED", until, `Tavily reported its usage limit: ${te.message}`);
        throw new QuotaDeferred(`tavily: ${te.message}`, "tavily", until);
      }
      if (kind === "auth") { await noteFailure("tavily", te.message, "ERROR", new Date(Date.now() + 30 * 60_000), "Authentication failed: check the API key"); break; }
      if (retryable(kind)) {
        const wait = attempt < 2 ? backoffMs(attempt, te.retryAfterMs) : null;
        if (wait != null) { await sleep(wait); continue; }
        const until = new Date(Date.now() + Math.max(te.retryAfterMs ?? 0, 60_000));
        await noteFailure("tavily", te.message, kind === "rate_limit" ? "RATE_LIMITED" : "ERROR", until, "Rate limited or unavailable: paused briefly");
        if (kind === "rate_limit") throw new QuotaDeferred(`tavily: ${te.message}`, "tavily", until);
        break;
      }
      break;
    }
  }
  throw new AllProvidersFailed(`Tavily search failed: ${lastErr}`, [{ provider: "tavily", reason: lastErr }]);
}

/**
 * Account usage as reported by Tavily itself (no credit is spent). Returns null when the endpoint is unavailable or
 * answers in an unexpected shape, so nothing is ever displayed that Tavily did not state.
 */
export async function tavilyUsage(): Promise<Limits | null> {
  const key = await getSecret("tavily");
  if (!key) return null;
  try {
    const j = await call("/usage", key, { timeoutMs: 15_000 });
    const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
    const used = num(j.account?.plan_usage) ?? num(j.key?.usage);
    const limit = num(j.account?.plan_limit) ?? num(j.key?.limit);
    if (used == null && limit == null) return null;
    const l: Limits = { credits: { used, limit, plan: typeof j.account?.current_plan === "string" ? j.account.current_plan : null }, capturedAt: new Date().toISOString(), source: "Tavily /usage endpoint" };
    await noteSuccess("tavily", l);
    return l;
  } catch {
    return null;
  }
}

/** Verifies the key without spending credits: the usage endpoint answering counts. A 401/403 means the key is wrong. */
export async function tavilyCheck(): Promise<{ ok: true; verified: "usage-endpoint" | "key-accepted"; limits: Limits | null } | { ok: false; error: string }> {
  const key = await getSecret("tavily");
  if (!key) return { ok: false, error: "No key stored." };
  try {
    const j = await call("/usage", key, { timeoutMs: 15_000 });
    void j;
    return { ok: true, verified: "usage-endpoint", limits: await tavilyUsage() };
  } catch (e) {
    const te = e as TavilyError;
    if (te.status === 401 || te.status === 403) return { ok: false, error: te.message };
    if (te.status === 404 || te.status === 405) return { ok: true, verified: "key-accepted", limits: null }; // endpoint not offered: key not rejected, but not proven by a search either
    return { ok: false, error: te.message };
  }
}
