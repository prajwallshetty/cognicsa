import "server-only";
import { db } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import { llm } from "@/lib/integrations/ai/run";
import { notify } from "@/lib/services/jobs/notify";
import { googleMeta, syncGa4, syncGa4Pages, syncSearchConsole, recordIntegrationError } from "@/lib/integrations/google/google";
import { detect } from "./detect";
import { ingest, prepareAction, autoExecute, OPEN_STATUSES } from "./actions";
import { measureDue } from "./measure";
import { learningStats } from "./learning";
import { getAutonomy, modeLabels } from "./settings";
import { DAY } from "./metrics";

export const stages = ["MONITOR", "ANALYSE", "IDENTIFY", "PRIORITISE", "GENERATE", "VALIDATE", "APPROVE", "IMPLEMENT", "MEASURE", "LEARN"] as const;
export type PlanSummary = {
  mode: number; stages: { stage: string; note: string }[]; created: number; prepared: number; autoExecuted: number; measured: number;
  open: { status: string; n: number }[]; top: { id: string; title: string; priority: number; kind: string }[]; dataNotes: string[]; skipped: string[];
};

const today = () => new Date(Date.now() - (Date.now() % DAY));

async function monitor(log: (m: string) => void, notes: string[]) {
  const meta = await googleMeta().catch(() => null);
  const ints = await db().integration.findMany();
  const last = (k: string) => ints.find((i) => i.key === k)?.lastSyncAt?.getTime() ?? 0;
  const stale = (k: string) => Date.now() - last(k) > 20 * 3_600_000;
  const out: string[] = [];
  if (meta?.gscSite) {
    if (stale("gsc")) { try { const r = await syncSearchConsole(); out.push(`GSC synced (${r.rows} rows)`); } catch (e) { const m = e instanceof Error ? e.message : String(e); await recordIntegrationError("gsc", m); notes.push(`Search Console sync failed: ${m}`); } }
    else out.push("GSC data is fresh");
  } else notes.push("Search Console is not connected; traffic-based analysis is unavailable.");
  if (meta?.ga4Property) {
    if (stale("ga4")) { try { await syncGa4(); await syncGa4Pages(); out.push("GA4 synced"); } catch (e) { const m = e instanceof Error ? e.message : String(e); await recordIntegrationError("ga4", m); notes.push(`GA4 sync failed: ${m}`); } }
    else out.push("GA4 data is fresh");
  } else notes.push("GA4 is not connected; engagement and conversion analysis falls back to enquiry records.");
  const dead = await db().job.count({ where: { status: "DEAD", finishedAt: { gte: new Date(Date.now() - DAY) } } });
  if (dead) notes.push(`${dead} automation job(s) failed in the last 24h.`);
  log(out.join("; ") || "No data sources connected");
  return out.join("; ") || "No data sources connected";
}

/** The daily loop: MONITOR → ANALYSE → IDENTIFY → PRIORITISE → GENERATE → VALIDATE → (APPROVE by humans) → IMPLEMENT (Mode 3 only) → MEASURE → LEARN. Idempotent per day. */
export async function runDailyMonitor(log: (m: string) => void = () => {}): Promise<PlanSummary> {
  const s = await getAutonomy();
  const st: PlanSummary["stages"] = [];
  const stage = (stg: string, note: string) => { st.push({ stage: stg, note }); log(`${stg}: ${note}`); };
  const dataNotes: string[] = [];

  stage("MONITOR", await monitor(log, dataNotes));
  const rep = await detect();
  dataNotes.push(...rep.dataNotes);
  stage("ANALYSE", `${rep.candidates.length} opportunity candidate(s) from measured data${rep.skipped.length ? `; ${rep.skipped.length} analysis step(s) skipped for missing data` : ""}`);
  stage("IDENTIFY", [...new Set(rep.candidates.map((c) => c.kind))].join(", ") || "nothing new");
  const { created, skipped } = await ingest(rep.candidates, s.newActionsPerRun);
  stage("PRIORITISE", `${created} new action(s) queued, ${skipped} already known`);

  let prepared = 0;
  if (s.mode >= 2) {
    const pending = await db().seoAction.findMany({ where: { status: "PROPOSED", validation: { equals: Prisma.DbNull } }, orderBy: { priority: "desc" }, take: s.maxLlmPerRun });
    for (const a of pending) {
      try { await prepareAction(a.id); prepared++; } catch (e) { log(`Could not prepare “${a.title}”: ${e instanceof Error ? e.message : e}`); }
    }
    stage("GENERATE", `${prepared} action(s) prepared with drafts/recommendations (limit ${s.maxLlmPerRun} AI calls per run)`);
    stage("VALIDATE", "Each prepared item was checked against deterministic rules (length, unsupported claims, content retention)");
  } else { stage("GENERATE", "Skipped: Mode 1 only monitors and recommends"); stage("VALIDATE", "Skipped: nothing generated in Mode 1"); }

  const waiting = await db().seoAction.count({ where: { status: { in: ["PROPOSED", "PREPARED"] } } });
  stage("APPROVE", `${waiting} action(s) waiting for a human decision`);
  const auto = await autoExecute(log);
  stage("IMPLEMENT", s.mode === 3 ? `${auto} permitted low-risk action(s) executed automatically` : "No automatic execution (Mode " + s.mode + ")");
  const m = await measureDue(log);
  stage("MEASURE", `${m.measured} action(s) and ${m.experiments} experiment(s) evaluated`);
  const ls = await learningStats();
  const learned = [...ls.values()].filter((k) => k.measured > 0);
  stage("LEARN", learned.length ? learned.map((k) => `${k.kind}: ${k.improved}/${k.measured} improved → priority ×${k.multiplier.toFixed(2)}`).join("; ") : "No measured outcomes yet; priorities use default weights");

  const grouped = await db().seoAction.groupBy({ by: ["status"], _count: true });
  const top = await db().seoAction.findMany({ where: { status: { in: ["PROPOSED", "PREPARED", "APPROVED"] } }, orderBy: { priority: "desc" }, take: 8, select: { id: true, title: true, priority: true, kind: true } });
  const summary: PlanSummary = { mode: s.mode, stages: st, created, prepared, autoExecuted: auto, measured: m.measured, open: grouped.map((g) => ({ status: g.status, n: g._count })), top, dataNotes: [...new Set(dataNotes)], skipped: rep.skipped };

  let narrative = deterministicNarrative(summary);
  if (s.mode >= 2 && top.length) {
    try {
      const t = await llm("research", `Write a 3-4 sentence plain-English daily SEO briefing for an academy marketing manager. Use ONLY these facts; do not add numbers or claims.\n${JSON.stringify({ mode: modeLabels[s.mode], newActions: created, waiting, top: top.slice(0, 5).map((x) => x.title), measured: m.measured, dataNotes: summary.dataNotes })}`, { purpose: "daily_plan", maxTokens: 300 });
      if (t?.trim()) narrative = t.trim();
    } catch { /* deterministic narrative stays */ }
  }
  const date = today();
  await db().seoPlan.upsert({ where: { date }, create: { date, summary: summary as never, narrative }, update: { summary: summary as never, narrative } });
  if (created > 0 || m.measured > 0) await notify("info", `SEO plan for today: ${waiting} action(s) need review`, narrative.slice(0, 500));
  return summary;
}

function deterministicNarrative(s: PlanSummary) {
  const waiting = s.open.filter((o) => ["PROPOSED", "PREPARED"].includes(o.status)).reduce((a, b) => a + b.n, 0);
  const parts = [`${s.created} new recommendation(s) were identified from real Search Console, GA4, audit and content data today; ${waiting} action(s) are waiting for review.`];
  if (s.top[0]) parts.push(`Highest priority: “${s.top[0].title}”.`);
  if (s.measured) parts.push(`${s.measured} earlier action(s) were measured.`);
  if (s.dataNotes.length) parts.push(`Data gaps: ${s.dataNotes.slice(0, 2).join(" ")}`);
  return parts.join(" ");
}

export { OPEN_STATUSES };
