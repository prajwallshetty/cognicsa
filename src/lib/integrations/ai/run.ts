import "server-only";
import { db } from "@/lib/prisma";
import { llmProviders, type LlmProvider } from "./providers";
import { ai } from "./orchestrator";
import { parseJson, taskFor } from "./tasks";
import { automationConfig, stricter } from "@/lib/services/system/automation-config";

export type AiRole = "research" | "writing" | "audit";
export type RoleModel = { provider: LlmProvider; model: string };
export type AiSettings = {
  defaultProvider: LlmProvider | null;
  roles: Record<AiRole, RoleModel | null>;
  maxTokens: Record<AiRole, number>;
  monthlyLimitUsd: number | null;
  monthlyTokenLimit: number | null;
  /** USD per 1M tokens, entered by the administrator. Costs are only computed for models with a price. */
  prices: Record<string, { in: number; out: number }>;
};

export const defaultAiSettings: AiSettings = {
  defaultProvider: null,
  roles: { research: null, writing: null, audit: null },
  maxTokens: { research: 3000, writing: 6000, audit: 2500 },
  monthlyLimitUsd: null,
  monthlyTokenLimit: null,
  prices: {},
};

export async function getAiSettings(): Promise<AiSettings> {
  const row = await db().setting.findUnique({ where: { key: "ai" } });
  return { ...defaultAiSettings, ...((row?.value as Partial<AiSettings>) ?? {}) };
}
export async function saveAiSettings(s: AiSettings) {
  await db().setting.upsert({ where: { key: "ai" }, create: { key: "ai", value: s as never }, update: { value: s as never } });
}

const monthStart = () => {
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
};

const dayStart = () => {
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
};

export async function tokensToday() {
  const r = await db().aiUsage.aggregate({ where: { createdAt: { gte: dayStart() } }, _sum: { inputTokens: true, outputTokens: true } });
  return (r._sum.inputTokens ?? 0) + (r._sum.outputTokens ?? 0);
}

export async function usageThisMonth() {
  // One aggregate query (this runs before every AI call; it used to load every row of the month).
  const where = { createdAt: { gte: monthStart() } };
  const [agg, unpriced] = await Promise.all([
    db().aiUsage.aggregate({ where, _count: true, _sum: { inputTokens: true, outputTokens: true, costUsd: true } }),
    db().aiUsage.count({ where: { ...where, costUsd: null } }),
  ]);
  return { calls: agg._count, tokens: (agg._sum.inputTokens ?? 0) + (agg._sum.outputTokens ?? 0), cost: agg._sum.costUsd ?? 0, unpriced };
}

export function costOf(s: AiSettings, model: string, inTok: number, outTok: number): number | null {
  const p = s.prices[model];
  return p ? (inTok * p.in + outTok * p.out) / 1_000_000 : null;
}

export { AiNotConfigured, QuotaDeferred, AllProvidersFailed } from "./orchestrator";
import { AiNotConfigured } from "./orchestrator";

/** Resolve which provider/model serves a role, falling back to the default provider's configured model. */
export async function resolveRole(role: AiRole, s?: AiSettings): Promise<RoleModel> {
  const st = s ?? (await getAiSettings());
  const m = st.roles[role] ?? (st.defaultProvider ? Object.values(st.roles).find((r) => r?.provider === st.defaultProvider) ?? null : null);
  if (!m) throw new AiNotConfigured(`No model is configured for "${role}". Connect a provider and choose models under SEO Engine → AI Control Centre.`);
  return m;
}

/**
 * Compatibility entry point used by the older SEO modules. The request is mapped onto a routed task, so it gains
 * provider routing, fallback, backoff, caching and quota control from the orchestrator.
 */
export async function llm(role: AiRole, prompt: string, opts: { system?: string; json?: boolean; purpose?: string; maxTokens?: number } = {}) {
  const st = await getAiSettings();
  const used = await usageThisMonth();
  const budget = stricter(st.monthlyLimitUsd, automationConfig().monthlyBudgetUsd);
  if (budget != null && used.cost >= budget) throw new Error(`Monthly spending limit of $${budget} reached.`);
  if (st.monthlyTokenLimit != null && used.tokens >= st.monthlyTokenLimit) throw new Error(`Monthly token limit of ${st.monthlyTokenLimit} reached.`);
  const task = taskFor(opts.purpose, role);
  const r = await ai(task, prompt, { system: opts.system, json: opts.json, role, maxTokens: opts.maxTokens ?? st.maxTokens[role] });
  return r.text;
}

export { parseJson };

export async function llmJson<T>(role: AiRole, prompt: string, opts: { system?: string; purpose?: string; maxTokens?: number } = {}): Promise<T> {
  return parseJson<T>(await llm(role, prompt, { ...opts, json: true }));
}

export const isProvider = (v: string): v is LlmProvider => (llmProviders as string[]).includes(v);
