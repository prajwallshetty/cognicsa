import "server-only";
import { db } from "@/lib/prisma";
import { credentialStatus } from "@/lib/credentials";
import { googleMeta } from "@/lib/integrations/google/google";
import { dbHealth, type DbHealth } from "./health";

export type Status = "connected" | "error" | "not_configured" | "untested" | "partial";
export type IntegrationCard = { key: string; label: string; status: Status; detail: string; checkedAt: string | null; live: boolean };

/** Statuses come from real checks: PostgreSQL and Prisma are probed on every call; provider statuses are the stored result of the last real connection test (re-run with “Re-test all”). */
export async function integrationCards(health?: DbHealth): Promise<{ cards: IntegrationCard[]; health: DbHealth }> {
  const h = health ?? (await dbHealth());
  const cards: IntegrationCard[] = [];
  const now = new Date().toISOString();
  cards.push({ key: "postgres", label: "PostgreSQL", live: true, checkedAt: now, status: !h.configured ? "not_configured" : h.postgres?.ok ? "connected" : "error", detail: !h.configured ? "DATABASE_URL is not set" : h.postgres?.ok ? `Version ${h.postgres.version} · ${h.postgres.latencyMs} ms` : (h.postgres && !h.postgres.ok ? h.postgres.error : "Unknown") });
  const pend = h.postgres?.ok ? h.postgres.migrations : null;
  cards.push({ key: "prisma", label: "Prisma", live: true, checkedAt: now, status: !h.configured ? "not_configured" : !h.prisma?.ok ? "error" : pend && (pend.failed.length || (pend.pending && pend.pending.length)) ? "partial" : "connected", detail: !h.configured ? "No database" : !h.prisma?.ok ? (h.prisma?.error ?? "Query failed") : pend ? (pend.failed.length ? `Failed migration: ${pend.failed.join(", ")}` : pend.pending?.length ? `${pend.pending.length} pending migration(s)` : `Query OK · ${pend.applied} migrations applied`) : "Query OK" });
  if (!h.configured) return { cards, health: h };
  const creds = await credentialStatus();
  const meta = await googleMeta().catch(() => ({} as Awaited<ReturnType<typeof googleMeta>>));
  const ints = await db().integration.findMany();
  const llm = (p: string, label: string) => {
    const c = creds.find((x) => x.provider === p)!;
    const status: Status = !c.connected ? "not_configured" : c.lastTestOk === false ? "error" : c.lastTestOk ? "connected" : "untested";
    cards.push({ key: p, label, live: false, status, checkedAt: c.lastTestAt?.toISOString() ?? null, detail: !c.connected ? "No API key saved" : c.lastError ?? (c.lastTestOk ? `Key …${c.last4} · ${c.models.length} models` : `Key …${c.last4} saved, not tested`) });
  };
  llm("openai", "OpenAI"); llm("anthropic", "Claude"); llm("gemini", "Gemini"); llm("groq", "Groq");
  const g = creds.find((x) => x.provider === "google")!;
  const sync = (k: string, label: string, selected: string | null | undefined, what: string) => {
    const i = ints.find((x) => x.key === k);
    const status: Status = !g.connected ? "not_configured" : !selected ? "partial" : i?.lastError ? "error" : i?.lastSyncAt ? "connected" : "untested";
    cards.push({ key: k, label, live: false, status, checkedAt: i?.lastSyncAt?.toISOString() ?? g.lastTestAt?.toISOString() ?? null, detail: !g.connected ? "Google is not connected" : !selected ? `Connected — choose a ${what}` : i?.lastError ?? (i?.lastSyncAt ? `${selected} · synced` : `${selected} · not synced yet`) });
  };
  sync("gsc", "Search Console", meta.gscSite, "property"); sync("ga4", "Google Analytics", meta.ga4Property, "GA4 property");
  const d = creds.find((x) => x.provider === "dataforseo")!;
  cards.push({ key: "keywords", label: "Keyword provider (DataForSEO)", live: false, status: !d.connected ? "not_configured" : d.lastTestOk === false ? "error" : d.lastTestOk ? "connected" : "untested", checkedAt: d.lastTestAt?.toISOString() ?? null, detail: !d.connected ? "Not configured: no search volume or difficulty is shown" : d.lastError ?? "Search volume and difficulty available" });
  return { cards, health: h };
}
