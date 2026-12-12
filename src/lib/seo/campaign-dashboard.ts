import "server-only";
import { db } from "@/lib/prisma";
import { credentialStatus, liveModelsFor } from "@/lib/credentials";
import { getAiSettings, usageThisMonth } from "@/lib/integrations/ai/run";
import { indexingReport } from "./indexing";
import { site } from "@/lib/site";
import { classifyPillar, PILLARS, type PillarKey } from "./pillars";
import { normalizePath } from "./paths";
import { getAutopilotConfig } from "./autopilot-config";
import { formatIst, nextIstSlot } from "./ist-schedule";

const DAY_MS = 86_400_000;
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

export interface PillarStats {
  key: PillarKey;
  name: string;
  shortName: string;
  priorityLabel: string;
  allocationPct: number;
  primaryTarget: string;
  primaryUrl: string;
  summary: string;
  coreTopics: string[];
  keywordsCount: number;
  publishedCount: number;
  clicks: number | null;
  impressions: number | null;
  avgPosition: number | null;
}

export async function getCampaignDashboardData() {
  const now = Date.now();
  const d28 = new Date(now - 28 * DAY_MS);

  const [
    autopilot,
    latestCampaign,
    lastSucceededCampaign,
    recentCampaigns,
    gscDaily,
    gscRowsByPage,
    publishedArticles,
    createdCmsPages,
    improvedOverrides,
    blockedDrafts,
    keywords,
    organicLeads,
    failedJobs7d,
    creds,
    aiSettings,
    usage,
    ix,
    ga4Daily,
  ] = await Promise.all([
    getAutopilotConfig(),
    db().seoCampaign.findFirst({
      orderBy: { createdAt: "desc" },
      include: {
        tasks: { orderBy: { stepOrder: "asc" } },
        logs: { orderBy: { createdAt: "desc" }, take: 40 },
        drafts: { orderBy: { createdAt: "desc" }, take: 30 },
      },
    }),
    db().seoCampaign.findFirst({
      where: { status: "COMPLETED" },
      orderBy: { finishedAt: "desc" },
      select: { id: true, name: true, finishedAt: true, summary: true },
    }),
    db().seoCampaign.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
      select: { id: true, name: true, status: true, startedAt: true, finishedAt: true, currentStep: true, totalSteps: true, summary: true, reportId: true },
    }),
    db().gscDaily.findMany({ where: { date: { gte: d28 } }, orderBy: { date: "asc" } }),
    db().gscRow.groupBy({
      by: ["page"],
      where: { date: { gte: d28 } },
      _sum: { clicks: true, impressions: true },
      _avg: { position: true },
    }),
    db().article.findMany({
      where: { status: "PUBLISHED" },
      select: { id: true, slug: true, title: true, source: true, targetKeyword: true, courseSlug: true, qualityReport: true, publishedAt: true, createdAt: true },
      orderBy: { publishedAt: "desc" },
      take: 30,
    }),
    db().cmsPage.count({ where: { status: "PUBLISHED" } }).catch(() => 0),
    db().seoCampaignDraft.findMany({
      where: { contentType: "landing_improvement", approvalStatus: "PUBLISHED" },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    db().seoCampaignDraft.findMany({
      where: { qualityPassed: false },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
    db().keyword.findMany({
      where: { status: { notIn: ["IGNORED", "ARCHIVED"] } },
      select: { id: true, term: true, targetPath: true, intent: true, source: true, priority: true },
      take: 2000,
    }),
    db().lead.count({ where: { channel: "organic", createdAt: { gte: d28 } } }).catch(() => 0),
    db().job.count({ where: { status: "DEAD", createdAt: { gte: new Date(now - 7 * DAY_MS) } } }),
    credentialStatus().catch(() => []),
    getAiSettings().catch(() => null),
    usageThisMonth().catch(() => ({ calls: 0, tokens: 0, cost: 0, unpriced: 0 })),
    indexingReport().catch(() => null),
    db().ga4Daily.findMany({ where: { date: { gte: d28 } } }),
  ]);

  const llmIds = new Set(["openai", "anthropic", "gemini", "groq", "openrouter"]);
  const connectedLlms = creds.filter((c) => c.connected && llmIds.has(c.provider));
  const activeProviderKey =
    (aiSettings?.defaultProvider && connectedLlms.some((c) => c.provider === aiSettings.defaultProvider) ? aiSettings.defaultProvider : null) ??
    (aiSettings?.roles?.writing?.provider && connectedLlms.some((c) => c.provider === aiSettings.roles.writing?.provider) ? aiSettings.roles.writing.provider : null) ??
    connectedLlms[0]?.provider ??
    null;

  let activeModel: string | null = null;
  if (activeProviderKey) {
    activeModel =
      aiSettings?.roles?.writing?.provider === activeProviderKey
        ? aiSettings.roles.writing.model
        : aiSettings?.roles?.research?.provider === activeProviderKey
          ? aiSettings.roles.research.model
          : null;
    if (!activeModel) {
      const live = await liveModelsFor(activeProviderKey).catch(() => []);
      activeModel = live[0] ?? null;
    }
  }

  const hasGsc = gscDaily.length > 0;
  const gscClicks = sum(gscDaily.map((d) => d.clicks));
  const gscImpressions = sum(gscDaily.map((d) => d.impressions));
  const gscPosition =
    hasGsc && gscImpressions > 0
      ? sum(gscDaily.map((d) => d.position * d.impressions)) / gscImpressions
      : hasGsc && gscDaily.length
        ? sum(gscDaily.map((d) => d.position)) / gscDaily.length
        : null;

  const pillarStats: PillarStats[] = PILLARS.map((p) => {
    const pKeywords = keywords.filter((k) => classifyPillar(k.term, k.targetPath) === p.key);
    const pPublished = publishedArticles.filter((a) => p.courseSlugs.includes(a.courseSlug) || classifyPillar(`${a.title} ${a.targetKeyword ?? ""}`) === p.key).length;

    const pGsc = gscRowsByPage.filter((r) => classifyPillar("", normalizePath(r.page)) === p.key);
    const pClicks = hasGsc ? sum(pGsc.map((r) => r._sum.clicks ?? 0)) : null;
    const pImpr = hasGsc ? sum(pGsc.map((r) => r._sum.impressions ?? 0)) : null;
    const pPos =
      hasGsc && pGsc.length
        ? sum(pGsc.map((r) => (r._avg.position ?? 0) * (r._sum.impressions ?? 1))) / Math.max(1, sum(pGsc.map((r) => r._sum.impressions ?? 1)))
        : null;

    const weights = latestCampaign?.pillarWeights as Record<string, number> | null;
    return {
      key: p.key,
      name: p.name,
      shortName: p.shortName,
      priorityLabel: p.priorityLabel,
      allocationPct: weights?.[p.key] ?? p.targetAllocationPct,
      primaryTarget: p.primaryTarget,
      primaryUrl: p.primaryUrl,
      summary: p.summary,
      coreTopics: p.coreTopics,
      keywordsCount: pKeywords.length,
      publishedCount: pPublished,
      clicks: pClicks,
      impressions: pImpr,
      avgPosition: pPos,
    };
  });

  const nextSlot = nextIstSlot(new Date(), autopilot.morningHourIst, autopilot.nightHourIst);
  const runningTask = latestCampaign?.tasks.find((t) => t.status === "RUNNING")?.label ?? null;
  const automationErrors = failedJobs7d + (latestCampaign?.tasks.filter((t) => t.status === "FAILED").length ?? 0);

  return {
    siteUrl: site.url,
    autopilot,
    nextScheduledRunIst: autopilot.enabled && !autopilot.paused && !autopilot.emergencyStopped ? nextSlot.labelIst : "Paused / Off",
    lastSuccessfulRunIst: lastSucceededCampaign?.finishedAt ? formatIst(lastSucceededCampaign.finishedAt) : "Not completed yet",
    latestCampaign,
    recentCampaigns: recentCampaigns.map((c) => ({
      ...c,
      startedAtIst: formatIst(c.startedAt),
    })),
    metrics: {
      automationStatus: autopilot.emergencyStopped
        ? "EMERGENCY STOPPED"
        : autopilot.paused
          ? "PAUSED"
          : autopilot.enabled
            ? "ON"
            : "OFF",
      runningTask,
      blogsPublished: publishedArticles.length,
      pagesCreated: createdCmsPages,
      pagesImproved: improvedOverrides.length,
      keywordsResearched: keywords.length,
      indexedPages: ix?.indexed ?? null,
      totalImportantUrls: ix?.total ?? null,
      gscConnected: hasGsc,
      organicClicks: hasGsc ? gscClicks : null,
      organicImpressions: hasGsc ? gscImpressions : null,
      avgPosition: gscPosition,
      ga4Connected: ga4Daily.length > 0,
      organicEnquiries: organicLeads,
      automationErrors,
      activeProvider: activeProviderKey,
      activeModel,
      connectedProvidersCount: connectedLlms.length,
      monthlyTokens: usage.tokens,
      monthlyCostUsd: usage.cost,
      monthlyLimitUsd: aiSettings?.monthlyLimitUsd ?? null,
    },
    pillars: pillarStats,
    publishedArticles: publishedArticles.slice(0, 12).map((a) => ({
      id: a.id,
      slug: a.slug,
      title: a.title,
      source: a.source,
      targetKeyword: a.targetKeyword,
      pillar: classifyPillar(`${a.title} ${a.targetKeyword ?? ""}`),
      qualityScore: (a.qualityReport as { score?: number } | null)?.score ?? null,
      publishedAtIst: formatIst(a.publishedAt ?? a.createdAt),
    })),
    improvedPages: improvedOverrides.map((d) => ({
      id: d.id,
      targetUrl: d.targetUrl,
      pillar: d.pillar,
      provider: d.provider,
      model: d.model,
      field: (d.auditResult as { field?: string } | null)?.field ?? "meta",
      proposed: (d.auditResult as { proposed?: string } | null)?.proposed ?? "",
      createdAtIst: formatIst(d.createdAt),
    })),
    blockedDrafts: blockedDrafts.map((d) => ({
      id: d.id,
      targetKeyword: d.targetKeyword,
      targetUrl: d.targetUrl,
      qualityScore: d.qualityScore,
      reasons: (d.auditResult as { safetyReasons?: string[] } | null)?.safetyReasons ?? ["Failed quality gate"],
      createdAtIst: formatIst(d.createdAt),
    })),
  };
}
