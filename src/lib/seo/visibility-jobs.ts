import "server-only";
import { db } from "@/lib/prisma";
import { notify } from "@/lib/services/jobs/notify";
import { brandReport } from "./brand";
import { lastHostCheck, runHostCheck, syncIndexing, indexingReport } from "./indexing";
import { serviceReport } from "./services";
import { socialReport } from "./social";

type Log = (m: string) => void;
const KEY = "visibility_history";
type History = Record<string, { at: string; [k: string]: unknown }[]>;

/** Appends one dated measurement. The history is what the report uses for before-and-after comparisons; it holds aggregates only. */
async function record(part: string, data: Record<string, unknown>) {
  const row = await db().setting.findUnique({ where: { key: KEY } });
  const h = ((row?.value as History | undefined) ?? {}) as History;
  h[part] = [...(h[part] ?? []), { at: new Date().toISOString(), ...data }].slice(-120);
  await db().setting.upsert({ where: { key: KEY }, create: { key: KEY, value: h as never }, update: { value: h as never } });
}
export async function visibilityHistory(): Promise<History> {
  return (((await db().setting.findUnique({ where: { key: KEY } }))?.value as History | undefined) ?? {}) as History;
}

/** Inspects stale important URLs (quota-aware), re-checks host/sitemap consistency and raises a notification when a new problem appears. */
export async function indexingSyncJob(log: Log) {
  const before = new Set((await lastHostCheck())?.problems.map((p) => p.message) ?? []);
  const host = await runHostCheck();
  log(`Host check: ${host.problems.length} problem(s)`);
  const fresh = host.problems.filter((p) => !before.has(p.message));
  if (fresh.length) await notify("warning", "Indexing problem detected", fresh.map((p) => `${p.severity}: ${p.message} Fix: ${p.fix}`).join("\n"));
  let inspected: Awaited<ReturnType<typeof syncIndexing>> | { skipped: string };
  try { inspected = await syncIndexing({ max: 12, staleHours: 24 }, log); } catch (e) { inspected = { skipped: e instanceof Error ? e.message : String(e) }; log(`Inspection skipped: ${(inspected as { skipped: string }).skipped}`); }
  const r = await indexingReport();
  await record("indexing", { indexed: r.indexed, notIndexed: r.notIndexed, notChecked: r.notChecked, total: r.total, hostProblems: host.problems.length });
  return { host: host.problems.length, inspected, indexed: r.indexed, notIndexed: r.notIndexed, notChecked: r.notChecked };
}

export async function brandAnalysisJob(log: Log) {
  const b = await brandReport(28);
  if (!b.hasData) { log("No Search Console data stored yet."); return { skipped: "no data" }; }
  await record("brand", { brandedImpressions: b.branded.impressions, brandedClicks: b.branded.clicks, nonBrandedImpressions: b.nonBranded.impressions, nonBrandedClicks: b.nonBranded.clicks, brandedPosition: b.branded.position });
  log(`Branded ${b.branded.impressions} impressions / ${b.branded.clicks} clicks; non-branded ${b.nonBranded.impressions} / ${b.nonBranded.clicks}`);
  return { branded: b.branded, nonBranded: b.nonBranded };
}

export async function socialReportJob(log: Log) {
  const s = await socialReport(28);
  await record("social", { ga4Connected: s.ga4Connected, byNetwork: s.byNetwork.map(({ key, sessions, keyEvents, enquiries }) => ({ key, sessions, keyEvents, enquiries })) });
  log(`Social referrals: ${s.byNetwork.map((n) => `${n.label} ${n.sessions}`).join(", ")}`);
  return { ga4Connected: s.ga4Connected, byNetwork: s.byNetwork };
}

export async function servicePerformanceJob(log: Log) {
  const s = await serviceReport(28);
  await record("services", { dedicated: s.rows.filter((r) => r.coverage === "DEDICATED").length, section: s.rows.filter((r) => r.coverage === "SECTION").length, none: s.rows.filter((r) => r.coverage === "NONE").length, clicks: s.rows.reduce((a, r) => a + r.clicks, 0), impressions: s.rows.reduce((a, r) => a + r.impressions, 0) });
  log(`Service coverage: ${s.rows.filter((r) => r.coverage === "DEDICATED").length} with their own page`);
  return { rows: s.rows.length };
}
