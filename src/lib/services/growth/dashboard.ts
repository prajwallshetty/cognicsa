import "server-only";
import { db } from "@/lib/prisma";
import { usageThisMonth, getAiSettings } from "@/lib/integrations/ai/run";
import { aggregate, byPage, totals, windows, DAY, toPath } from "./metrics";
import { learningStats } from "./learning";
import { getAutonomy } from "./settings";

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
export type Delta = { cur: number; prev: number; pct: number | null };
const delta = (cur: number, prev: number): Delta => ({ cur, prev, pct: prev > 0 ? (cur - prev) / prev : null });

/** Everything the Growth dashboard shows. Absent data is reported as absent, never estimated. */
export async function growthDashboard() {
  const now = Date.now();
  const { cur, prev } = windows(28);
  const [curRows, prevRows, daily, ga, plan, actions, experiments, reviews, leads, audit, usage, ai, auto, learn, integ, dead] = await Promise.all([
    aggregate(cur), aggregate(prev),
    db().gscDaily.findMany({ where: { date: { gte: new Date(now - 112 * DAY) } }, orderBy: { date: "asc" } }),
    db().ga4Daily.findMany({ where: { date: { gte: new Date(now - 56 * DAY) } }, orderBy: { date: "asc" } }),
    db().seoPlan.findFirst({ orderBy: { date: "desc" } }),
    db().seoAction.findMany({ orderBy: [{ priority: "desc" }, { createdAt: "desc" }], take: 400 }),
    db().experiment.findMany({ orderBy: { createdAt: "desc" }, take: 20 }),
    db().articleReview.findMany({ orderBy: { score: "asc" }, take: 8 }),
    db().lead.findMany({ where: { createdAt: { gte: new Date(now - 90 * DAY) } } }),
    db().auditRun.findFirst({ where: { status: "DONE" }, orderBy: { startedAt: "desc" } }),
    usageThisMonth(), getAiSettings(), getAutonomy(), learningStats(),
    db().integration.findMany(),
    db().job.count({ where: { status: "DEAD", createdAt: { gte: new Date(now - 7 * DAY) } } }),
  ]);
  const hasGsc = daily.length > 0;
  const t = totals(curRows), p = totals(prevRows);
  const issues = audit ? await db().auditIssue.groupBy({ by: ["severity"], where: { runId: audit.id }, _count: true }) : [];
  const pc = byPage(curRows), pp = byPage(prevRows);
  const declining = [...pp].map(([page, b]) => ({ page, before: b.clicks, after: pc.get(page)?.clicks ?? 0 })).filter((r) => r.before >= 5 && r.after < r.before * 0.8).sort((a, b) => b.before - b.after - (a.before - a.after)).slice(0, 8);

  const open = actions.filter((a) => ["PROPOSED", "PREPARED", "APPROVED", "POSTPONED"].includes(a.status));
  const measured = actions.filter((a) => a.status === "MEASURED");
  const verdict = (a: (typeof actions)[number]) => (a.outcome as { verdict?: string; confounders?: string[] } | null);
  const improved = measured.filter((a) => verdict(a)?.verdict === "IMPROVED");
  const notImproved = measured.filter((a) => verdict(a)?.verdict && verdict(a)?.verdict !== "IMPROVED");
  const organicLeads = leads.filter((l) => l.channel === "organic");
  const byStatus = (rows: typeof leads) => Object.fromEntries(["NEW", "QUALIFIED", "ADMITTED", "LOST"].map((s) => [s, rows.filter((l) => l.status === s).length]));
  const sync = (k: string) => integ.find((i) => i.key === k)?.lastSyncAt ?? null;

  return {
    hasGsc, hasGa: ga.length > 0, sync: { gsc: sync("gsc"), ga4: sync("ga4") },
    performance: hasGsc ? { clicks: delta(t.clicks, p.clicks), impressions: delta(t.impressions, p.impressions), ctr: delta(t.ctr, p.ctr), position: { cur: t.position, prev: p.position } } : null,
    trend: daily.map((d) => ({ date: d.date.toISOString().slice(0, 10), clicks: d.clicks, impressions: d.impressions })),
    organic: ga.length ? { sessions: delta(sum(ga.filter((g) => g.date.getTime() >= now - 28 * DAY).map((g) => g.organicSessions)), sum(ga.filter((g) => g.date.getTime() < now - 28 * DAY).map((g) => g.organicSessions))) } : null,
    plan, open, declining, reviews,
    counts: { open: open.length, pending: actions.filter((a) => ["PROPOSED", "PREPARED"].includes(a.status)).length, approved: actions.filter((a) => a.status === "APPROVED").length, executed: actions.filter((a) => a.status === "EXECUTED").length, measured: measured.length },
    completed: actions.filter((a) => ["EXECUTED", "MEASURED"].includes(a.status)).sort((a, b) => (b.executedAt?.getTime() ?? 0) - (a.executedAt?.getTime() ?? 0)).slice(0, 10),
    improved: improved.slice(0, 8), notImproved: notImproved.slice(0, 8),
    learning: [...learn.values()],
    experiments: { running: experiments.filter((e) => e.status === "RUNNING").length, list: experiments.slice(0, 5) },
    leads: { total: leads.length, organic: organicLeads.length, all: byStatus(leads), organicByStatus: byStatus(organicLeads) },
    audit: audit ? { at: audit.startedAt, pages: audit.pagesCrawled, bySeverity: Object.fromEntries(issues.map((i) => [i.severity, i._count])) } : null,
    usage: { ...usage, limitUsd: ai.monthlyLimitUsd ?? null, limitTokens: ai.monthlyTokenLimit ?? null }, autonomy: auto, failedJobs: dead,
    toPath,
  };
}
export type GrowthDashboard = Awaited<ReturnType<typeof growthDashboard>>;
