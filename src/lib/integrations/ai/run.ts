import "server-only";
import { db } from "@/lib/prisma";
import { getSecret } from "@/lib/credentials";
import { callProvider, llmProviders, type LlmProvider } from "./providers";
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
  const rows = await db().aiUsage.findMany({ where: { createdAt: { gte: monthStart() } } });
  const tokens = rows.reduce((a, r) => a + r.inputTokens + r.outputTokens, 0);
  const cost = rows.reduce((a, r) => a + (r.costUsd ?? 0), 0);
  const unpriced = rows.filter((r) => r.costUsd == null).length;
  return { calls: rows.length, tokens, cost, unpriced };
}

export function costOf(s: AiSettings, model: string, inTok: number, outTok: number): number | null {
  const p = s.prices[model];
  return p ? (inTok * p.in + outTok * p.out) / 1_000_000 : null;
}

export class AiNotConfigured extends Error {}

/** Resolve which provider/model serves a role, falling back to the default provider's configured model. */
export async function resolveRole(role: AiRole, s?: AiSettings): Promise<RoleModel> {
  const st = s ?? (await getAiSettings());
  const m = st.roles[role] ?? (st.defaultProvider ? Object.values(st.roles).find((r) => r?.provider === st.defaultProvider) ?? null : null);
  if (!m) throw new AiNotConfigured(`No model is configured for "${role}". Connect a provider and choose models under SEO Engine → AI Control Centre.`);
  return m;
}

export async function llm(role: AiRole, prompt: string, opts: { system?: string; json?: boolean; purpose?: string; maxTokens?: number } = {}) {
  const st = await getAiSettings();
  const m = await resolveRole(role, st);
  const key = await getSecret(m.provider);
  if (!key) throw new AiNotConfigured(`The ${m.provider} API key is not connected.`);

  const used = await usageThisMonth();
  // Limits from the AI centre, tightened by the server's SEO_MONTHLY_BUDGET_USD / SEO_DAILY_TOKEN_LIMIT.
  const env = automationConfig();
  const budget = stricter(st.monthlyLimitUsd, env.monthlyBudgetUsd);
  if (budget != null && used.cost >= budget) throw new Error(`Monthly spending limit of $${budget} reached.`);
  if (env.dailyTokenLimit != null && (await tokensToday()) >= env.dailyTokenLimit) throw new Error(`Daily token limit of ${env.dailyTokenLimit} reached (SEO_DAILY_TOKEN_LIMIT).`);
  if (st.monthlyTokenLimit != null && used.tokens >= st.monthlyTokenLimit) throw new Error(`Monthly token limit of ${st.monthlyTokenLimit} reached.`);

  const r = await callProvider(m.provider, key, { model: m.model, system: opts.system, prompt, json: opts.json, maxTokens: opts.maxTokens ?? st.maxTokens[role] });
  await db().aiUsage.create({
    data: { provider: m.provider, model: m.model, purpose: opts.purpose ?? role, inputTokens: r.inputTokens, outputTokens: r.outputTokens, costUsd: costOf(st, m.model, r.inputTokens, r.outputTokens) },
  });
  return r.text;
}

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

export async function llmJson<T>(role: AiRole, prompt: string, opts: { system?: string; purpose?: string; maxTokens?: number } = {}): Promise<T> {
  const text = await llm(role, prompt, { ...opts, json: true });
  try {
    return parseJson<T>(text);
  } catch {
    const retry = await llm(role, `${prompt}\n\nYour previous reply was not valid JSON. Reply with valid JSON only.`, { ...opts, json: true });
    return parseJson<T>(retry);
  }
}

export const isProvider = (v: string): v is LlmProvider => (llmProviders as string[]).includes(v);
