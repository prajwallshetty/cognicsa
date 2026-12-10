import "server-only";
import { db } from "@/lib/prisma";
import { brandReport } from "./brand";
import { indexingReport, lastHostCheck } from "./indexing";
import { socialReport } from "./social";
import { serviceReport } from "./services";

/** Everything the Visibility & brand dashboard and the report need. Every figure is read from stored Google data; absent data stays absent. */
export async function visibilitySummary(days = 28) {
  const from = new Date(Date.now() - days * 86_400_000);
  const [index, brand, social, services, host, gscDaily] = await Promise.all([
    indexingReport(), brandReport(days), socialReport(days), serviceReport(days), lastHostCheck(),
    db().gscDaily.findMany({ where: { date: { gte: from } }, select: { clicks: true, impressions: true, position: true } }),
  ]);
  const clicks = gscDaily.reduce((a, d) => a + d.clicks, 0), impressions = gscDaily.reduce((a, d) => a + d.impressions, 0);
  const position = impressions ? gscDaily.reduce((a, d) => a + d.position * d.impressions, 0) / impressions : null;
  const fixes = [
    ...(host?.problems ?? []).map((p) => ({ severity: p.severity as string, what: p.message, fix: p.fix })),
    ...index.rows.filter((r) => r.diagnosis.state === "NOT_INDEXED").flatMap((r) => r.diagnosis.actions.slice(0, 1).map((a) => ({ severity: "HIGH", what: `${r.path}: ${r.diagnosis.exclusion ?? "not indexed"}`, fix: a }))),
  ];
  return {
    days, index, brand, social, services, host, fixes,
    organic: { hasData: gscDaily.length > 0, clicks, impressions, ctr: impressions ? clicks / impressions : null, position },
  };
}
export type VisibilitySummary = Awaited<ReturnType<typeof visibilitySummary>>;
