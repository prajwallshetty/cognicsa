import "server-only";
import { db } from "@/lib/prisma";
import { notify } from "@/lib/services/jobs/notify";
import { measureEffect, type Metric } from "./metrics";
import { evaluateExperiment } from "./experiments";

/** MEASURE + LEARN: evaluates every executed action / experiment whose window (plus data lag) has closed. */
export async function measureDue(log: (m: string) => void = () => {}) {
  const due = await db().seoAction.findMany({ where: { status: "EXECUTED", measureAt: { lte: new Date() } } });
  const verdicts: string[] = [];
  for (const a of due) {
    const sm = a.successMetric as { metric: Metric; windowDays: number; scope: { path?: string; query?: string } };
    try {
      const effect = await measureEffect({ metric: sm.metric, scope: sm.scope, start: a.executedAt!, days: sm.windowDays, ignoreActionId: a.id });
      await db().seoAction.update({ where: { id: a.id }, data: { status: "MEASURED", outcome: { ...effect, measuredAt: new Date().toISOString() } as never } });
      verdicts.push(`${a.title}: ${effect.verdict}`);
      log(`Measured “${a.title}” → ${effect.verdict}${effect.confounders.length ? " (confounded)" : ""}`);
    } catch (e) { log(`Could not measure “${a.title}”: ${e instanceof Error ? e.message : e}`); }
  }
  const exps = await db().experiment.findMany({ where: { status: "RUNNING" }, select: { id: true, name: true } });
  for (const e of exps) {
    const r = await evaluateExperiment(e.id).catch((err) => { log(`Experiment ${e.name}: ${err}`); return null; });
    if (r) { verdicts.push(`Experiment ${e.name}: ${r.primary.verdict}`); log(`Experiment “${e.name}” → ${r.primary.verdict}`); }
  }
  const woke = await db().seoAction.updateMany({ where: { status: "POSTPONED", postponedUntil: { lte: new Date() } }, data: { status: "PROPOSED", postponedUntil: null } });
  if (woke.count) log(`${woke.count} postponed action(s) are back in the queue`);
  if (verdicts.length) await notify("info", `${verdicts.length} SEO result(s) measured`, verdicts.join("\n"));
  return { measured: due.length, experiments: exps.length };
}
