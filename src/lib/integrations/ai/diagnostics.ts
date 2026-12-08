import "server-only";
import { db } from "@/lib/prisma";
import { envHas, getSecret, liveModelsFor, recordTest } from "@/lib/credentials";
import { callProvider, ProviderHttpError, testProvider } from "./providers";
import { noteFailure, noteSuccess } from "./quota";
import { classifyError, parseJson, pickModel, type AiProvider } from "./tasks";
import { tavilyCheck, tavilySearch } from "./research";
import { limitsFrom } from "./orchestrator";

export type Step = { name: string; ok: boolean; detail: string };
export type Diagnosis = { provider: "groq" | "gemini" | "tavily"; at: string; ok: boolean; steps: Step[]; spentTokens: number; spentCredits: number };

const save = async (d: Diagnosis) => {
  const row = await db().setting.findUnique({ where: { key: "ai_diagnostics" } });
  const all = { ...((row?.value as Record<string, Diagnosis>) ?? {}), [d.provider]: d };
  await db().setting.upsert({ where: { key: "ai_diagnostics" }, create: { key: "ai_diagnostics", value: all as never }, update: { value: all as never } });
};
export async function lastDiagnoses(): Promise<Record<string, Diagnosis>> {
  return ((await db().setting.findUnique({ where: { key: "ai_diagnostics" } }))?.value ?? {}) as Record<string, Diagnosis>;
}

/**
 * Independent live test of one provider: key present → authenticates against the model list (no tokens) → a tiny completion
 * in plain mode and in JSON mode (≈ 60 tokens) so authentication, model availability and response parsing are all exercised.
 * Tavily is checked through its usage endpoint (no credits); a real search (1 credit) only runs when `spendCredit` is set.
 */
export async function diagnose(provider: "groq" | "gemini" | "tavily", opts: { spendCredit?: boolean } = {}): Promise<Diagnosis> {
  const steps: Step[] = [];
  let spentTokens = 0, spentCredits = 0;
  const push = (name: string, ok: boolean, detail: string) => { steps.push({ name, ok, detail }); return ok; };
  const finish = async () => { const d: Diagnosis = { provider, at: new Date().toISOString(), ok: steps.every((s) => s.ok), steps, spentTokens, spentCredits }; await save(d); return d; };

  const key = await getSecret(provider);
  if (!push("API key present", Boolean(key), key ? (envHas(provider) ? "supplied by the environment" : "stored encrypted in the database") : "No key. Add one under Settings → Integrations (or the environment variable).")) return finish();

  if (provider === "tavily") {
    const c = await tavilyCheck();
    if (!c.ok) { push("Authentication", false, c.error); await recordTest("tavily", false, c.error); await noteFailure("tavily", c.error, "ERROR"); return finish(); }
    await recordTest("tavily", true);
    push("Authentication", true, c.verified === "usage-endpoint" ? "Tavily's usage endpoint accepted the key (no credits used)." : "The key was not rejected, but the usage endpoint is not offered, so it is not proven until a search runs.");
    if (c.limits?.credits) push("Usage reported by Tavily", true, `${c.limits.credits.used ?? "?"} used of ${c.limits.credits.limit ?? "?"}${c.limits.credits.plan ? ` (${c.limits.credits.plan})` : ""}`);
    if (opts.spendCredit) {
      try {
        const r = await tavilySearch("what is search engine optimization", { depth: "basic", max: 2, module: "diagnostics", fresh: true, priority: "critical" });
        spentCredits = r.credits ?? 0;
        push("Live search (1 basic credit)", r.sources.length > 0, `${r.sources.length} result(s); credits ${r.creditsEstimated ? "estimated at the published rate" : "reported by Tavily"}: ${r.credits}`);
      } catch (e) { push("Live search (1 basic credit)", false, e instanceof Error ? e.message : String(e)); }
    } else push("Live search", true, "Skipped to save credits. Use “Test with a real search (1 credit)” to verify result parsing.");
    return finish();
  }

  const list = await testProvider(provider, key!);
  if (!list.ok) { push("Authentication and model list", false, list.error); await recordTest(provider, false, list.error); await noteFailure(provider, list.error, "ERROR"); return finish(); }
  push("Authentication and model list", true, `${list.models.length} model(s) listed by the provider`);
  await recordTest(provider, true, undefined, { models: list.models });
  const live = await liveModelsFor(provider);
  const light = pickModel(provider, "light", live), heavy = pickModel(provider, "heavy", live);
  if (!push("Model selection", Boolean(light && heavy), light && heavy ? `light tasks → ${light}; heavy tasks → ${heavy} (both present in the provider's live list)` : "No suitable text model found in the live list.")) return finish();

  for (const [label, json] of [["Completion", false], ["JSON-mode completion", true]] as const) {
    const t0 = Date.now();
    try {
      const r = await callProvider(provider as AiProvider, key!, { model: light!, prompt: json ? 'Reply with exactly this JSON: {"ok":true}' : "Reply with the single word OK.", maxTokens: 64, json });
      spentTokens += r.inputTokens + r.outputTokens;
      await db().aiUsage.create({ data: { provider, model: light!, purpose: "diagnostic", taskType: "diagnostic.ping", module: "diagnostics", status: "OK", inputTokens: r.inputTokens, outputTokens: r.outputTokens, latencyMs: Date.now() - t0 } });
      const parsed = json ? (() => { try { return parseJson<{ ok?: boolean }>(r.text); } catch { return null; } })() : null;
      const good = json ? parsed?.ok === true : r.text.trim().length > 0;
      push(label, good, good ? `answered in ${Date.now() - t0} ms (${r.inputTokens + r.outputTokens} tokens)` : `unexpected reply: ${r.text.slice(0, 80)}`);
      if (good) await noteSuccess(provider, limitsFrom(provider, r.headers));
    } catch (e) {
      const status = e instanceof ProviderHttpError ? e.status : null;
      const msg = e instanceof Error ? e.message : String(e);
      const kind = classifyError(status, msg);
      await db().aiUsage.create({ data: { provider, model: light!, purpose: "diagnostic", taskType: "diagnostic.ping", module: "diagnostics", status: kind === "rate_limit" || kind === "daily_quota" ? "RATE_LIMITED" : "ERROR", inputTokens: 0, outputTokens: 0, error: `${kind}: ${msg}`.slice(0, 400), httpStatus: status ?? undefined } });
      push(label, false, `${kind}: ${msg}`);
      break;
    }
  }
  return finish();
}
