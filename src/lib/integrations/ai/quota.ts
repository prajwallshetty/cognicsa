import "server-only";
import { db } from "@/lib/prisma";
import { automationConfig } from "@/lib/services/system/automation-config";
import { defaultBudgets, nextUtcMidnight, quotaDecision, type AnyProvider, type Budgets, type Decision, type Need, type Priority, type Usage } from "./tasks";

const dayStart = (d = new Date()) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
const monthStart = (d = new Date()) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));

export async function getBudgets(): Promise<Budgets> {
  const row = await db().setting.findUnique({ where: { key: "ai_budgets" } });
  const saved = (row?.value ?? {}) as Partial<Budgets>;
  return { groq: { ...defaultBudgets.groq, ...saved.groq }, gemini: { ...defaultBudgets.gemini, ...saved.gemini }, tavily: { ...defaultBudgets.tavily, ...saved.tavily } };
}
export async function saveBudgets(b: Budgets) {
  await db().setting.upsert({ where: { key: "ai_budgets" }, create: { key: "ai_budgets", value: b as never }, update: { value: b as never } });
}

/** Tavily bills 1 credit per basic search and 2 per advanced one when the response does not report credits. */
export const tavilyCostEstimate = (taskType: string | null) => (taskType?.endsWith("advanced") ? 2 : 1);

/** Requests that actually reached the provider count against its quota; cache hits, skips and 429s do not. */
const COUNTED = ["OK", "ERROR"];

export async function usageFor(provider: AnyProvider, now = new Date()): Promise<Usage> {
  const rows = await db().aiUsage.findMany({ where: { provider, status: { in: COUNTED }, createdAt: { gte: monthStart(now) } }, select: { createdAt: true, inputTokens: true, outputTokens: true, credits: true, taskType: true } });
  const ds = dayStart(now);
  const u: Usage = { dayRequests: 0, monthRequests: 0, dayTokens: 0, monthTokens: 0, dayCredits: 0, monthCredits: 0 };
  for (const r of rows) {
    const t = r.inputTokens + r.outputTokens;
    const c = provider === "tavily" ? (r.credits ?? tavilyCostEstimate(r.taskType)) : 0;
    u.monthRequests++; u.monthTokens += t; u.monthCredits += c;
    if (r.createdAt >= ds) { u.dayRequests++; u.dayTokens += t; u.dayCredits += c; }
  }
  return u;
}

/** Server-wide guard rails from the environment (SEO_DAILY_TOKEN_LIMIT, SEO_MONTHLY_BUDGET_USD), summed over all providers. */
async function globalGuard(need: Need, now: Date): Promise<Decision> {
  const cfg = automationConfig();
  if (cfg.dailyTokenLimit != null) {
    const r = await db().aiUsage.aggregate({ where: { createdAt: { gte: dayStart(now) }, status: { in: COUNTED } }, _sum: { inputTokens: true, outputTokens: true } });
    const used = (r._sum.inputTokens ?? 0) + (r._sum.outputTokens ?? 0);
    if (used + need.tokens > cfg.dailyTokenLimit) return { ok: false, scope: "daily", metric: "tokens", limit: cfg.dailyTokenLimit, used, retryAt: nextUtcMidnight(now), reason: `Server daily token limit reached (${used} of ${cfg.dailyTokenLimit}, SEO_DAILY_TOKEN_LIMIT).` };
  }
  return { ok: true };
}

export type Gate = Decision | { ok: false; scope: "blocked"; reason: string; retryAt: Date };

/** Everything that can stop a call to `provider` right now, in one place. */
export async function gate(provider: AnyProvider, need: Need, priority: Priority, now = new Date()): Promise<Gate> {
  const st = await db().providerState.findUnique({ where: { provider } });
  if (st?.blockedUntil && st.blockedUntil > now) return { ok: false, scope: "blocked", reason: `${provider} is paused until ${st.blockedUntil.toISOString().slice(0, 16).replace("T", " ")} UTC: ${st.blockReason ?? "provider reported a limit"}`, retryAt: st.blockedUntil };
  const g = await globalGuard(need, now);
  if (!g.ok) return g;
  return quotaDecision(provider, (await getBudgets())[provider], await usageFor(provider, now), need, priority, now);
}

export type Limits = { remainingRequests?: number | null; remainingTokens?: number | null; limitRequests?: number | null; limitTokens?: number | null; resetRequests?: string | null; resetTokens?: string | null; credits?: { used?: number | null; limit?: number | null; plan?: string | null } | null; capturedAt: string; source: string };

export async function noteSuccess(provider: AnyProvider, limits?: Limits | null) {
  await db().providerState.upsert({
    where: { provider },
    create: { provider, lastStatus: "OK", lastSuccessAt: new Date(), consecutiveFailures: 0, ...(limits ? { limits: limits as never } : {}) },
    update: { lastStatus: "OK", lastSuccessAt: new Date(), consecutiveFailures: 0, ...(limits ? { limits: limits as never } : {}) },
  });
}

/** Records a failure and, for rate limits or auth problems, pauses the provider so queued work waits instead of hammering it. */
export async function noteFailure(provider: AnyProvider, error: string, status: "ERROR" | "RATE_LIMITED", blockUntil?: Date | null, reason?: string) {
  const now = new Date();
  await db().providerState.upsert({
    where: { provider },
    create: { provider, lastStatus: status, lastError: error.slice(0, 500), lastErrorAt: now, consecutiveFailures: 1, blockedUntil: blockUntil ?? null, blockReason: blockUntil ? (reason ?? error).slice(0, 300) : null },
    update: { lastStatus: status, lastError: error.slice(0, 500), lastErrorAt: now, consecutiveFailures: { increment: 1 }, ...(blockUntil ? { blockedUntil: blockUntil, blockReason: (reason ?? error).slice(0, 300) } : {}) },
  });
}

export async function clearBlock(provider: AnyProvider) {
  await db().providerState.updateMany({ where: { provider }, data: { blockedUntil: null, blockReason: null } });
}

export type QuotaRow = {
  provider: AnyProvider;
  usage: Usage;
  budget: Budgets[AnyProvider];
  state: { blockedUntil: Date | null; blockReason: string | null; lastStatus: string | null; lastError: string | null; lastErrorAt: Date | null; lastSuccessAt: Date | null; limits: Limits | null } | null;
  counts: { ok: number; error: number; rateLimited: number; cached: number; skipped: number };
  byModule: { module: string; requests: number; tokens: number }[];
};

export async function quotaOverview(now = new Date()): Promise<QuotaRow[]> {
  const budgets = await getBudgets();
  const out: QuotaRow[] = [];
  for (const provider of ["groq", "gemini", "tavily"] as const) {
    const [usage, st, grouped, mods] = await Promise.all([
      usageFor(provider, now),
      db().providerState.findUnique({ where: { provider } }),
      db().aiUsage.groupBy({ by: ["status"], where: { provider, createdAt: { gte: monthStart(now) } }, _count: true }),
      db().aiUsage.groupBy({ by: ["module"], where: { provider, status: { in: COUNTED }, createdAt: { gte: monthStart(now) } }, _count: true, _sum: { inputTokens: true, outputTokens: true } }),
    ]);
    const n = (s: string) => grouped.find((g) => g.status === s)?._count ?? 0;
    out.push({
      provider, usage, budget: budgets[provider],
      state: st ? { blockedUntil: st.blockedUntil, blockReason: st.blockReason, lastStatus: st.lastStatus, lastError: st.lastError, lastErrorAt: st.lastErrorAt, lastSuccessAt: st.lastSuccessAt, limits: (st.limits as Limits | null) ?? null } : null,
      counts: { ok: n("OK"), error: n("ERROR"), rateLimited: n("RATE_LIMITED"), cached: n("CACHED"), skipped: n("SKIPPED") },
      byModule: mods.map((m) => ({ module: m.module ?? "unassigned", requests: m._count, tokens: (m._sum.inputTokens ?? 0) + (m._sum.outputTokens ?? 0) })).sort((a, b) => b.requests - a.requests),
    });
  }
  return out;
}

export async function purgeExpiredCache() {
  return (await db().aiCache.deleteMany({ where: { expiresAt: { lt: new Date() } } })).count;
}
