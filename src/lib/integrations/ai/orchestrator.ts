import "server-only";
import { db } from "@/lib/prisma";
import { getSecret, liveModelsFor } from "@/lib/credentials";
import { callProvider, ProviderHttpError, type LlmProvider, type LlmResult } from "./providers";
import { gate, noteFailure, noteSuccess, type Limits } from "./quota";
import {
  backoffMs, cacheKey, classifyError, estimateTokens, nextUtcMidnight, parseDuration, parseJson, pickModel, retryable, tasks,
  type AiProvider, type ErrorKind, type Priority, type TaskType,
} from "./tasks";

export class AiNotConfigured extends Error {}
/** Work that cannot run until quota returns. The job queue re-queues it for `retryAt` without spending a retry. */
export class QuotaDeferred extends Error {
  constructor(message: string, readonly provider: string, readonly retryAt: Date) { super(message); }
}
export class AllProvidersFailed extends Error {
  constructor(message: string, readonly attempts: { provider: string; reason: string }[]) { super(message); }
}

export type AiOptions = {
  system?: string;
  json?: boolean;
  module?: string;
  priority?: Priority;
  maxTokens?: number;
  /** Skip the cache and always call a provider. */
  fresh?: boolean;
  /** Legacy role (research | writing | audit): an explicitly configured paid provider is only a last resort for it. */
  role?: string;
  /** Return an error string to reject a parsed JSON reply (the provider is then treated as having failed the task). */
  validate?: (parsed: unknown) => string | null;
};
export type AiResult = { text: string; provider: string; model: string; cached: boolean; fallbackFrom: string | null; attempts: number };

type AiSetting = { providerModels?: Partial<Record<AiProvider, string>>; roles?: Record<string, { provider: string; model: string } | null>; prices?: Record<string, { in: number; out: number }> };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const liveModels = async (provider: AiProvider) => (await liveModelsFor(provider)).filter((m) => typeof m === "string");

async function record(d: { provider: string; model: string; task: string; module?: string; status: string; inputTokens?: number; outputTokens?: number; latencyMs?: number; error?: string; httpStatus?: number | null; fallbackFrom?: string | null; purpose?: string; costUsd?: number | null }) {
  await db().aiUsage.create({
    data: { provider: d.provider, model: d.model, purpose: d.purpose ?? d.task, taskType: d.task, module: d.module, status: d.status, inputTokens: d.inputTokens ?? 0, outputTokens: d.outputTokens ?? 0, latencyMs: d.latencyMs, error: d.error?.slice(0, 400), httpStatus: d.httpStatus ?? undefined, fallbackFrom: d.fallbackFrom ?? undefined, costUsd: d.costUsd ?? undefined },
  });
}

export function limitsFrom(provider: string, h: Record<string, string> | undefined): Limits | null {
  if (!h || provider !== "groq" || !("x-ratelimit-remaining-requests" in h || "x-ratelimit-remaining-tokens" in h)) return null;
  const n = (k: string) => (k in h && Number.isFinite(Number(h[k])) ? Number(h[k]) : null);
  return { remainingRequests: n("x-ratelimit-remaining-requests"), remainingTokens: n("x-ratelimit-remaining-tokens"), limitRequests: n("x-ratelimit-limit-requests"), limitTokens: n("x-ratelimit-limit-tokens"), resetRequests: h["x-ratelimit-reset-requests"] ?? null, resetTokens: h["x-ratelimit-reset-tokens"] ?? null, capturedAt: new Date().toISOString(), source: "Groq response headers" };
}

/**
 * Runs one AI task. Order of business: cache → pick provider (task route, connected, not paused, within budget, live model)
 * → call with bounded exponential backoff → validate → record usage → on failure fall back to the next eligible provider.
 * Never retries forever: at most 3 tries per provider, a few seconds of waiting in total, then fallback or deferral.
 */
export async function ai(task: TaskType, prompt: string, o: AiOptions = {}): Promise<AiResult> {
  const spec = tasks[task];
  const json = o.json ?? ("json" in spec ? spec.json : false) ?? false;
  const maxTokens = o.maxTokens ?? spec.maxTokens;
  const priority = o.priority ?? "normal";
  const mod = o.module ?? spec.module;
  const key = cacheKey(task, o.system, prompt, json);

  if (spec.ttlHours > 0 && !o.fresh) {
    const hit = await db().aiCache.findUnique({ where: { key } });
    if (hit && hit.expiresAt > new Date()) {
      let valid = true;
      if (json) { try { const p = parseJson(hit.response); valid = !o.validate || !o.validate(p); } catch { valid = false; } }
      if (valid) {
        await db().aiCache.update({ where: { key }, data: { hits: { increment: 1 } } });
        await record({ provider: hit.provider, model: hit.model, task,  module: mod, status: "CACHED" });
        return { text: hit.response, provider: hit.provider, model: hit.model, cached: true, fallbackFrom: null, attempts: 0 };
      }
    }
  }

  const settingRow = await db().setting.findUnique({ where: { key: "ai" } });
  const st = (settingRow?.value ?? {}) as AiSetting;
  const need = { tokens: estimateTokens(prompt, o.system, maxTokens), credits: 0 };

  type Cand = { provider: LlmProvider; model: string; free: boolean };
  const cands: Cand[] = [];
  const notes: { provider: string; reason: string }[] = [];
  let earliest: { provider: string; at: Date; reason: string } | null = null;
  let anyConnected = false;
  for (const provider of spec.prefer) {
    if (!(await getSecret(provider))) { notes.push({ provider, reason: "not connected" }); continue; }
    anyConnected = true;
    const model = pickModel(provider, spec.tier, await liveModels(provider), st.providerModels?.[provider] ?? null);
    if (!model) { notes.push({ provider, reason: "no model confirmed by the live model list — run the connection test under Settings → Integrations" }); continue; }
    const g = await gate(provider, need, priority);
    if (!g.ok) {
      notes.push({ provider, reason: g.reason });
      if (!earliest || g.retryAt < earliest.at) earliest = { provider, at: g.retryAt, reason: g.reason };
      continue;
    }
    cands.push({ provider, model, free: true });
  }
  // An administrator who explicitly configured a paid provider for this role may still rely on it when no free provider can serve.
  const explicit = o.role ? st.roles?.[o.role] : null;
  if (!cands.length && explicit && (explicit.provider === "openai" || explicit.provider === "anthropic") && (await getSecret(explicit.provider as LlmProvider))) {
    anyConnected = true;
    cands.push({ provider: explicit.provider as LlmProvider, model: explicit.model, free: false });
  }
  if (!cands.length) {
    if (earliest) throw new QuotaDeferred(`${task}: no provider has capacity. ${notes.map((n) => `${n.provider}: ${n.reason}`).join(" | ")}`, earliest.provider, earliest.at);
    throw new AiNotConfigured(anyConnected ? `${task}: ${notes.map((n) => `${n.provider}: ${n.reason}`).join(" | ")}` : `${task}: no AI provider is connected (needs ${spec.prefer.join(" or ")}). Add a key under Settings → Integrations.`);
  }

  const failures: { provider: string; reason: string }[] = [];
  let firstFailed: string | null = null;
  let attemptsTotal = 0;
  for (const c of cands) {
    const key2 = (await getSecret(c.provider))!;
    let invalidTries = 0;
    for (let attempt = 0; attempt < 3; attempt++) {
      attemptsTotal++;
      const t0 = Date.now();
      let r: LlmResult | null = null;
      try {
        r = await callProvider(c.provider, key2, { model: c.model, system: o.system, prompt, json, maxTokens });
        if (!r.text.trim()) throw Object.assign(new Error("Empty reply"), { kind: "invalid_output" as ErrorKind });
        if (json) {
          let parsed: unknown;
          try { parsed = parseJson(r.text); } catch { throw Object.assign(new Error("Reply was not valid JSON"), { kind: "invalid_output" as ErrorKind }); }
          const why = o.validate?.(parsed);
          if (why) throw Object.assign(new Error(`Reply failed validation: ${why}`), { kind: "invalid_output" as ErrorKind });
        }
        const lim = limitsFrom(c.provider, r.headers);
        await noteSuccess(c.provider as AiProvider, lim);
        if (lim && ((lim.remainingRequests ?? 1) <= 0 || (lim.remainingTokens ?? 1e9) < 200)) {
          const wait = parseDuration((lim.remainingRequests ?? 1) <= 0 ? lim.resetRequests : lim.resetTokens);
          if (wait) await noteFailure(c.provider as AiProvider, "Provider reported the window is exhausted", "RATE_LIMITED", new Date(Date.now() + wait), "Provider-reported limit window exhausted (response headers)");
        }
        const cost = st.prices?.[c.model] ? (r.inputTokens * st.prices[c.model].in + r.outputTokens * st.prices[c.model].out) / 1e6 : null;
        await record({ provider: c.provider, model: c.model, task,  module: mod, status: "OK", inputTokens: r.inputTokens, outputTokens: r.outputTokens, latencyMs: Date.now() - t0, fallbackFrom: firstFailed, costUsd: cost });
        if (spec.ttlHours > 0) {
          const expiresAt = new Date(Date.now() + spec.ttlHours * 3_600_000);
          await db().aiCache.upsert({ where: { key }, create: { key, taskType: task, provider: c.provider, model: c.model, response: r.text, expiresAt }, update: { provider: c.provider, model: c.model, response: r.text, expiresAt, createdAt: new Date(), hits: 0 } });
        }
        return { text: r.text, provider: c.provider, model: c.model, cached: false, fallbackFrom: firstFailed, attempts: attemptsTotal };
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        const status = e instanceof ProviderHttpError ? e.status : null;
        const kind: ErrorKind = (e as { kind?: ErrorKind }).kind ?? classifyError(status, e instanceof ProviderHttpError ? `${msg} ${e.body}` : msg, e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError"));
        const retryAfter = e instanceof ProviderHttpError ? e.retryAfterMs : null;
        await record({ provider: c.provider, model: c.model, task,  module: mod, status: kind === "rate_limit" || kind === "daily_quota" ? "RATE_LIMITED" : "ERROR", latencyMs: Date.now() - t0, error: `${kind}: ${msg}`, httpStatus: status, fallbackFrom: firstFailed });
        const now = Date.now();
        if (kind === "daily_quota") {
          const hint = parseDuration((msg.match(/try again in ([\dhms.\s]+?)(?:[.,]|$)/i) ?? [])[1]?.replace(/\s/g, ""));
          const until = hint && hint < 86_400_000 ? new Date(now + hint + 1000) : nextUtcMidnight(new Date());
          await noteFailure(c.provider as AiProvider, msg, "RATE_LIMITED", until, `Provider quota exhausted: ${msg.slice(0, 160)}`);
          failures.push({ provider: c.provider, reason: `daily quota exhausted: ${msg}` });
          if (!earliest || until < earliest.at) earliest = { provider: c.provider, at: until, reason: msg };
          break;
        }
        if (kind === "auth") {
          await noteFailure(c.provider as AiProvider, msg, "ERROR", new Date(now + 30 * 60_000), "Authentication failed: check the API key");
          failures.push({ provider: c.provider, reason: `authentication failed: ${msg}` });
          break;
        }
        if (kind === "invalid_output") {
          if (++invalidTries < 2) continue; // one repair attempt on the same provider, then fall back
          failures.push({ provider: c.provider, reason: `${msg} (after ${invalidTries} tries)` });
          break;
        }
        if (retryable(kind)) {
          const wait = attempt < 2 ? backoffMs(attempt, retryAfter) : null;
          if (wait != null) { await sleep(wait); continue; }
          const until = new Date(now + Math.max(retryAfter ?? 0, kind === "rate_limit" ? 60_000 : 120_000));
          await noteFailure(c.provider as AiProvider, msg, kind === "rate_limit" ? "RATE_LIMITED" : "ERROR", until, kind === "rate_limit" ? "Rate limited: paused briefly" : `Repeated ${kind} errors: paused briefly`);
          failures.push({ provider: c.provider, reason: `${kind}: ${msg}` });
          if (kind === "rate_limit" && (!earliest || until < earliest.at)) earliest = { provider: c.provider, at: until, reason: msg };
          break;
        }
        await noteFailure(c.provider as AiProvider, msg, "ERROR");
        failures.push({ provider: c.provider, reason: `${kind}: ${msg}` });
        break;
      }
    }
    firstFailed ??= c.provider;
  }
  // Every eligible provider failed. If the cause is only a limit, hand the work back to the queue instead of failing it.
  if (earliest && failures.every((f) => /quota|rate_limit|rate limit/i.test(f.reason))) {
    throw new QuotaDeferred(`${task}: ${failures.map((f) => `${f.provider}: ${f.reason}`).join(" | ")}`, earliest.provider, earliest.at);
  }
  throw new AllProvidersFailed(`${task} failed on every eligible provider. ${failures.map((f) => `${f.provider}: ${f.reason}`).join(" | ")}`, failures);
}

/** `ai()` for JSON replies. The orchestrator already validates parseability and repairs once per provider. */
export async function aiJson<T>(task: TaskType, prompt: string, o: Omit<AiOptions, "json"> = {}): Promise<T & { _meta?: never }> {
  const r = await ai(task, prompt, { ...o, json: true });
  return parseJson<T & { _meta?: never }>(r.text);
}
