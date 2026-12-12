import "server-only";
import { db } from "@/lib/prisma";
import { credentialStatus, liveModelsFor } from "@/lib/credentials";
import { getAiSettings, usageThisMonth } from "@/lib/integrations/ai/run";
import { indexingReport } from "./indexing";
import { site } from "@/lib/site";
import { classifyPillar, PILLARS, type PillarKey } from "./pillars";
import { normalizePath } from "./paths";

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
  draftsPending: number;
  publishedCount: number;
  clicks: number | null;
  impressions: number | null;
  avgPosition: number | null;
}

export async function getCampaignDashboardData() {
  const now = Date.now();
  const d28 = new Date(now - 28 * DAY_MS);

  const [
    latestCampaign,
    lastSucceededCampaign,
    recentCampaigns,
    gscDaily,
    gscRowsByPage,
    articles,
    pendingProposals,
    pendingLinks,
    keywords,
    failedJobs7d,
    creds,
    aiSettings,
    usage,
    ix,
    seoSetting,
    latestAudit,
    ga4Daily,
  ] = await Promise.all([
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
      take: 6,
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
      select: { id: true, slug: true, title: true, status: true, source: true, targetKeyword: true, courseSlug: true, qualityReport: true, createdAt: true, publishedAt: true, reviewedBy: true },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    db().seoProposal.findMany({
      where: { status: "PENDING" },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
    db().linkSuggestion.findMany({
      where: { status: "PENDING" },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
    db().keyword.findMany({
      where: { status: { notIn: ["IGNORED", "ARCHIVED"] } },
      select: { id: true, term: true, targetPath: true, intent: true, source: true, priority: true },
      take: 2000,
    }),
    db().job.count({ where: { status: "DEAD", createdAt: { gte: new Date(now - 7 * DAY_MS) } } }),
    credentialStatus().catch(() => []),
    getAiSettings().catch(() => null),
    usageThisMonth().catch(() => ({ calls: 0, tokens: 0, cost: 0, unpriced: 0 })),
    indexingReport().catch(() => null),
    db().setting.findUnique({ where: { key: "seo" } }).catch(() => null),
    db().auditRun.findFirst({ where: { status: "DONE" }, orderBy: { startedAt: "desc" }, include: { _count: { select: { issues: true } } } }),
    db().ga4Daily.findMany({ where: { date: { gte: d28 } } }),
  ]);

  // Active LLM provider summary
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

  // GSC totals
  const hasGsc = gscDaily.length > 0;
  const gscClicks = sum(gscDaily.map((d) => d.clicks));
  const gscImpressions = sum(gscDaily.map((d) => d.impressions));
  const gscPosition =
    hasGsc && gscImpressions > 0
      ? sum(gscDaily.map((d) => d.position * d.impressions)) / gscImpressions
      : hasGsc && gscDaily.length
        ? sum(gscDaily.map((d) => d.position)) / gscDaily.length
        : null;

  // Per-pillar rollups from real database records
  const pillarStats: PillarStats[] = PILLARS.map((p) => {
    const pKeywords = keywords.filter((k) => classifyPillar(k.term, k.targetPath) === p.key);
    const pArticles = articles.filter((a) => p.courseSlugs.includes(a.courseSlug) || classifyPillar(`${a.title} ${a.targetKeyword ?? ""}`) === p.key);
    const pDraftsPending = pArticles.filter((a) => a.status === "DRAFT" || a.status === "IN_REVIEW").length;
    const pPublished = pArticles.filter((a) => a.status === "PUBLISHED").length;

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
      draftsPending: pDraftsPending,
      publishedCount: pPublished,
      clicks: pClicks,
      impressions: pImpr,
      avgPosition: pPos,
    };
  });

  const pendingArticles = articles.filter((a) => a.status === "IN_REVIEW" || a.status === "DRAFT" || a.status === "APPROVED");
  const automationErrors = failedJobs7d + (latestCampaign?.tasks.filter((t) => t.status === "FAILED").length ?? 0);

  return {
    siteUrl: site.url,
    latestCampaign,
    lastSucceededCampaign,
    recentCampaigns,
    metrics: {
      automationStatus: latestCampaign?.status ?? "IDLE",
      lastCampaignDate: latestCampaign?.startedAt ?? null,
      lastSuccessfulRun: lastSucceededCampaign?.finishedAt ?? null,
      activeCampaignName: latestCampaign && ["RUNNING", "QUEUED", "PAUSED"].includes(latestCampaign.status) ? latestCampaign.name : null,
      indexedPages: ix?.indexed ?? null,
      totalImportantUrls: ix?.total ?? null,
      gscConnected: hasGsc,
      organicClicks: hasGsc ? gscClicks : null,
      organicImpressions: hasGsc ? gscImpressions : null,
      avgPosition: gscPosition,
      ga4Connected: ga4Daily.length > 0,
      keyEvents: ga4Daily.length ? sum(ga4Daily.map((d) => d.keyEvents)) : null,
      awaitingApproval: pendingArticles.length + pendingProposals.length + pendingLinks.length,
      pendingArticlesCount: pendingArticles.length,
      pendingProposalsCount: pendingProposals.length,
      pendingLinksCount: pendingLinks.length,
      automationErrors,
      activeProvider: activeProviderKey,
      activeModel,
      connectedProvidersCount: connectedLlms.length,
      monthlyTokens: usage.tokens,
      monthlyCostUsd: usage.cost,
      monthlyLimitUsd: aiSettings?.monthlyLimitUsd ?? null,
      weeklyDrafts: Number((seoSetting?.value as { weeklyDrafts?: number } | undefined)?.weeklyDrafts ?? 2),
      auditIssues: latestAudit?._count.issues ?? null,
      auditPages: latestAudit?.pagesCrawled ?? null,
    },
    pillars: pillarStats,
    pendingArticles: pendingArticles.slice(0, 20).map((a) => ({
      id: a.id,
      slug: a.slug,
      title: a.title,
      status: a.status,
      source: a.source,
      targetKeyword: a.targetKeyword,
      courseSlug: a.courseSlug,
      pillar: classifyPillar(`${a.title} ${a.targetKeyword ?? ""}`),
      qualityScore: (a.qualityReport as { score?: number } | null)?.score ?? null,
      qualityPassed: (a.qualityReport as { passed?: boolean } | null)?.passed ?? null,
      createdAt: a.createdAt,
    })),
    pendingProposals: pendingProposals.slice(0, 20),
    pendingLinks: pendingLinks.slice(0, 15),
    integrations: creds.map((c) => ({
      provider: c.provider,
      label: c.label,
      connected: c.connected,
      ok: c.lastTestOk,
      error: c.lastError,
    })),
  };
}
