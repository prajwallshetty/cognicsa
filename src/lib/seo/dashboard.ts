import "server-only";
import { db } from "@/lib/prisma";
import { credentialStatus } from "@/lib/credentials";
import { usageThisMonth, getAiSettings } from "@/lib/integrations/ai/run";
import { staticSlugs } from "@/lib/academy/content/blog";
import { workflows } from "@/lib/services/jobs/scheduler";
import { site } from "@/lib/academy/site";

const day = 86_400_000;
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/** Everything the overview dashboard shows. Every figure comes from the database; absent data is reported as absent. */
export async function overview() {
  const now = Date.now();
  const d28 = new Date(now - 28 * day), d56 = new Date(now - 56 * day);
  const [daily, ga, topQ, topP, creds, integrations, latestAudit, counts, automations, failed, declining, aiSettings, usage] = await Promise.all([
    db().gscDaily.findMany({ where: { date: { gte: d56 } }, orderBy: { date: "asc" } }),
    db().ga4Daily.findMany({ where: { date: { gte: d56 } }, orderBy: { date: "asc" } }),
    db().gscRow.groupBy({ by: ["query"], where: { date: { gte: d28 } }, _sum: { clicks: true, impressions: true }, _avg: { position: true }, orderBy: { _sum: { clicks: "desc" } }, take: 10 }),
    db().gscRow.groupBy({ by: ["page"], where: { date: { gte: d28 } }, _sum: { clicks: true, impressions: true }, _avg: { position: true }, orderBy: { _sum: { clicks: "desc" } }, take: 10 }),
    credentialStatus(),
    db().integration.findMany(),
    db().auditRun.findFirst({ where: { status: "DONE" }, orderBy: { startedAt: "desc" } }),
    Promise.all([db().article.count({ where: { status: "PUBLISHED" } }), db().article.count({ where: { status: "IN_REVIEW", source: "AI" } }), db().keyword.count({ where: { status: "NEW" } }), db().contentPlan.count({ where: { status: "PLANNED" } }), db().linkSuggestion.count({ where: { status: "PENDING" } }), db().seoProposal.count({ where: { status: "PENDING" } })]),
    db().automation.findMany(),
    db().job.count({ where: { status: "DEAD", createdAt: { gte: new Date(now - 7 * day) } } }),
    db().setting.findUnique({ where: { key: "declining" } }),
    getAiSettings(),
    usageThisMonth(),
  ]);

  const cur = daily.filter((d) => d.date >= d28), prev = daily.filter((d) => d.date < d28);
  const gscConnected = daily.length > 0;
  const clicks = sum(cur.map((d) => d.clicks)), impressions = sum(cur.map((d) => d.impressions));
  const pClicks = sum(prev.map((d) => d.clicks)), pImpr = sum(prev.map((d) => d.impressions));
  const gaCur = ga.filter((d) => d.date >= d28);
  const open = latestAudit ? await db().auditIssue.groupBy({ by: ["severity"], where: { runId: latestAudit.id }, _count: true }) : [];

  return {
    gsc: gscConnected ? {
      clicks, impressions, pClicks, pImpr,
      ctr: impressions ? clicks / impressions : 0,
      position: cur.length ? sum(cur.map((d) => d.position * d.impressions)) / Math.max(1, sum(cur.map((d) => d.impressions))) : 0,
      series: cur.map((d) => ({ date: d.date.toISOString().slice(0, 10), clicks: d.clicks, impressions: d.impressions })),
    } : null,
    ga4: gaCur.length ? { sessions: sum(gaCur.map((d) => d.sessions)), organic: sum(gaCur.map((d) => d.organicSessions)), keyEvents: sum(gaCur.map((d) => d.keyEvents)), series: gaCur.map((d) => ({ date: d.date.toISOString().slice(0, 10), organic: d.organicSessions })) } : null,
    topQueries: topQ.map((r) => ({ query: r.query, clicks: r._sum.clicks ?? 0, impressions: r._sum.impressions ?? 0, position: r._avg.position ?? 0 })),
    topPages: topP.map((r) => ({ page: r.page, clicks: r._sum.clicks ?? 0, impressions: r._sum.impressions ?? 0, position: r._avg.position ?? 0 })),
    published: { cms: counts[0], static: staticSlugs.length },
    pendingAi: counts[1],
    keywordOpportunities: counts[2],
    plannedTopics: counts[3],
    pendingLinks: counts[4],
    pendingFixes: counts[5],
    audit: latestAudit ? { at: latestAudit.finishedAt ?? latestAudit.startedAt, pages: latestAudit.pagesCrawled, bySeverity: Object.fromEntries(open.map((o) => [o.severity, o._count])) } : null,
    declining: (declining?.value as { page: string; before: number; after: number }[] | undefined) ?? [],
    automations: workflows.map((w) => ({ ...w, row: automations.find((a) => a.key === w.key) ?? null })),
    failedJobs7d: failed,
    integrations: [
      ...creds.map((c) => ({ key: c.provider, label: c.label, connected: c.connected, ok: c.lastTestOk, error: c.lastError, at: c.lastTestAt })),
      ...["gsc", "ga4"].map((k) => { const i = integrations.find((x) => x.key === k); return { key: k, label: k === "gsc" ? "Search Console data sync" : "GA4 data sync", connected: Boolean(i?.lastSyncAt), ok: i ? !i.lastError : null, error: i?.lastError ?? null, at: i?.lastSyncAt ?? null }; }),
    ],
    ai: { configured: Boolean(aiSettings.defaultProvider || Object.values(aiSettings.roles).some(Boolean)), usage, limitUsd: aiSettings.monthlyLimitUsd },
    siteUrl: `${site.url}`,
  };
}
