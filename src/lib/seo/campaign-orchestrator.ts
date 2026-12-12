import "server-only";
import { db } from "@/lib/prisma";
import { site } from "@/lib/site";
import { routes } from "@/lib/routes";
import { categories } from "@/lib/blog/types";
import { offerings } from "./catalogue";
import { credentialStatus, liveModelsFor } from "@/lib/credentials";
import { getAiSettings, usageThisMonth, AiNotConfigured, QuotaDeferred, llmJson } from "@/lib/integrations/ai/run";
import { googleMeta } from "@/lib/integrations/google/google";
import { enqueue } from "@/lib/services/jobs/queue";
import { notify } from "@/lib/services/jobs/notify";
import { runAudit } from "./audit";
import { inventory } from "./inventory";
import { gscOpportunities, maintainKeywords } from "./keyword-engine";
import { discoverKeywords } from "./keywords";
import { heuristicIntent, normTerm, similarTopic } from "./keyword-rules";
import { generateArticle } from "./content";
import { generateLinkSuggestions } from "./links";
import { hostCheck, indexingReport } from "./indexing";
import { buildReport } from "./reports";
import { checkQuality, existingTitles } from "./quality";
import {
  allPillarSeedKeywords,
  CAMPAIGN_STAGES,
  classifyPillar,
  computePillarAllocation,
  detectCannibalisation,
  mapKeywordToTargetUrl,
  PILLARS,
  type CampaignStageKey,
  type PillarKey,
} from "./pillars";
import { claimReason } from "./student-keywords";
import { automationConfig } from "@/lib/services/system/automation-config";

type LogLevel = "info" | "warn" | "error" | "success";

interface ProviderSummary {
  configured: boolean;
  provider: string | null;
  model: string | null;
  connectedProviders: string[];
  monthlyTokens: number;
  monthlyCostUsd: number;
  monthlyLimitUsd: number | null;
}

const SIX_HOURS_MS = 6 * 3_600_000;
const DAY_MS = 86_400_000;

async function addLog(campaignId: string, level: LogLevel, message: string, taskKey?: string, meta?: object) {
  await db().seoCampaignLog.create({
    data: {
      campaignId,
      taskKey: taskKey ?? null,
      level,
      message: message.slice(0, 1500),
      meta: meta ? (meta as never) : undefined,
    },
  });
}

async function resolveActiveProvider(): Promise<ProviderSummary> {
  const [creds, aiSettings, usage] = await Promise.all([
    credentialStatus().catch(() => []),
    getAiSettings().catch(() => null),
    usageThisMonth().catch(() => ({ calls: 0, tokens: 0, cost: 0, unpriced: 0 })),
  ]);
  const llmIds = new Set(["openai", "anthropic", "gemini", "groq", "openrouter"]);
  const connected = creds.filter((c) => c.connected && llmIds.has(c.provider)).map((c) => c.provider);

  const preferred =
    aiSettings?.defaultProvider && connected.includes(aiSettings.defaultProvider)
      ? aiSettings.defaultProvider
      : aiSettings?.roles?.writing?.provider && connected.includes(aiSettings.roles.writing.provider)
        ? aiSettings.roles.writing.provider
        : connected[0] ?? null;

  let model: string | null = null;
  if (preferred) {
    model =
      aiSettings?.roles?.writing?.provider === preferred
        ? aiSettings.roles.writing.model
        : aiSettings?.roles?.research?.provider === preferred
          ? aiSettings.roles.research.model
          : null;
    if (!model) {
      const live = await liveModelsFor(preferred).catch(() => []);
      model = live[0] ?? null;
    }
  }

  return {
    configured: connected.length > 0,
    provider: preferred,
    model,
    connectedProviders: connected,
    monthlyTokens: usage.tokens,
    monthlyCostUsd: usage.cost,
    monthlyLimitUsd: aiSettings?.monthlyLimitUsd ?? null,
  };
}

/**
 * Ensures there is at most one active (QUEUED/RUNNING/PAUSED) campaign unless forceNew is set.
 * If a previous campaign is paused or has unfinished steps, resumes it instead of duplicating work.
 */
export async function startOrResumeCampaign(opts: { userEmail: string; forceNew?: boolean }): Promise<{ campaignId: string; mode: "started" | "resumed" | "already_running"; message: string }> {
  const active = await db().seoCampaign.findFirst({
    where: { status: { in: ["RUNNING", "QUEUED"] } },
    orderBy: { createdAt: "desc" },
  });
  if (active) {
    return {
      campaignId: active.id,
      mode: "already_running",
      message: `Campaign "${active.name}" is already ${active.status.toLowerCase()}.`,
    };
  }

  if (!opts.forceNew) {
    const paused = await db().seoCampaign.findFirst({
      where: { status: "PAUSED" },
      orderBy: { createdAt: "desc" },
    });
    if (paused) {
      await db().seoCampaign.update({
        where: { id: paused.id },
        data: { status: "QUEUED", pausedAt: null, error: null },
      });
      await addLog(paused.id, "info", `Campaign resumed by ${opts.userEmail}.`);
      await enqueue("seo_campaign", { campaignId: paused.id }, { maxAttempts: 1, priority: 2, dedupeKey: `seo_campaign:${paused.id}:resume:${Date.now()}` });
      return {
        campaignId: paused.id,
        mode: "resumed",
        message: `Resumed paused campaign "${paused.name}".`,
      };
    }
  }

  const lastCompleted = await db().seoCampaign.findFirst({
    where: { status: { in: ["COMPLETED", "FAILED"] } },
    orderBy: { createdAt: "desc" },
  });

  // Compute adaptive pillar allocation from real GSC impressions if available
  const since = new Date(Date.now() - 28 * DAY_MS);
  const gscPages = await db().gscRow.groupBy({
    by: ["page"],
    where: { date: { gte: since } },
    _sum: { impressions: true },
  }).catch(() => []);
  const impressionsByPillar: Partial<Record<PillarKey, number>> = { academy: 0, software_embedded: 0, industrial_ai: 0 };
  for (const row of gscPages) {
    const p = classifyPillar("", row.page);
    impressionsByPillar[p] = (impressionsByPillar[p] ?? 0) + (row._sum.impressions ?? 0);
  }
  const pillarWeights = computePillarAllocation(gscPages.length ? impressionsByPillar : undefined);

  const stamp = new Date().toISOString().slice(0, 16).replace("T", " ");
  const idempotencyKey = `campaign:${opts.userEmail}:${new Date().toISOString().slice(0, 16)}`;
  const providerSummary = await resolveActiveProvider();

  let campaign;
  try {
    campaign = await db().seoCampaign.create({
      data: {
        name: `Cognicsa SEO Campaign — ${stamp} UTC`,
        status: "QUEUED",
        currentStep: 0,
        totalSteps: CAMPAIGN_STAGES.length,
        idempotencyKey: opts.forceNew ? `${idempotencyKey}:${Date.now()}` : idempotencyKey,
        reusedFromId: lastCompleted?.id ?? null,
        startedBy: opts.userEmail,
        providerSummary: providerSummary as never,
        pillarWeights: pillarWeights as never,
        tasks: {
          create: CAMPAIGN_STAGES.map((s) => ({
            stepOrder: s.stepOrder,
            key: s.key,
            label: s.label,
            status: "PENDING",
          })),
        },
      },
    });
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") {
      const existing = await db().seoCampaign.findUniqueOrThrow({ where: { idempotencyKey } });
      return { campaignId: existing.id, mode: "already_running", message: `Campaign "${existing.name}" was just started.` };
    }
    throw e;
  }

  await addLog(campaign.id, "info", `Campaign created by ${opts.userEmail}.${lastCompleted ? ` Reusing valid research from previous campaign.` : ""}`);
  return {
    campaignId: campaign.id,
    mode: "started",
    message: `Started campaign "${campaign.name}".`,
  };
}

export async function pauseCampaign(campaignId: string, userEmail: string) {
  const c = await db().seoCampaign.findUniqueOrThrow({ where: { id: campaignId } });
  if (!["QUEUED", "RUNNING"].includes(c.status)) throw new Error("Only queued or running campaigns can be paused.");
  await db().seoCampaign.update({ where: { id: campaignId }, data: { status: "PAUSED", pausedAt: new Date() } });
  await addLog(campaignId, "warn", `Pause requested by ${userEmail}. Will stop safely after the current step.`);
}

export async function cancelCampaign(campaignId: string, userEmail: string) {
  const c = await db().seoCampaign.findUniqueOrThrow({ where: { id: campaignId } });
  if (["COMPLETED", "CANCELLED"].includes(c.status)) throw new Error("This campaign has already ended.");
  await db().seoCampaign.update({ where: { id: campaignId }, data: { status: "CANCELLED", finishedAt: new Date() } });
  await addLog(campaignId, "warn", `Campaign cancelled by ${userEmail}.`);
}

async function isInterrupted(campaignId: string): Promise<"PAUSED" | "CANCELLED" | null> {
  const row = await db().seoCampaign.findUnique({ where: { id: campaignId }, select: { status: true } });
  if (!row) return "CANCELLED";
  if (row.status === "PAUSED" || row.status === "CANCELLED") return row.status;
  return null;
}

/** Executes the 12-stage SEO automation campaign sequentially, persisting every step and respecting pause/cancel. */
export async function runCampaignWorker(campaignId: string, log: (m: string) => void = () => {}) {
  const campaign = await db().seoCampaign.findUnique({
    where: { id: campaignId },
    include: { tasks: { orderBy: { stepOrder: "asc" } } },
  });
  if (!campaign) throw new Error(`Campaign ${campaignId} not found.`);
  if (["COMPLETED", "CANCELLED"].includes(campaign.status)) {
    log(`Campaign is already ${campaign.status}; skipping.`);
    return { status: campaign.status };
  }
  if (campaign.status === "PAUSED") {
    log("Campaign is paused; skipping.");
    return { status: "PAUSED" };
  }

  await db().seoCampaign.update({ where: { id: campaignId }, data: { status: "RUNNING", error: null } });

  const ctx: {
    providerSummary: ProviderSummary;
    auditRunId: string | null;
    auditIssues: number;
    pagesAudited: number;
    keywordsSeeded: number;
    keywordsFoundGsc: number;
    keywordsDiscoveredAi: number;
    cannibalisationCount: number;
    plansCreated: number;
    draftsGenerated: number;
    proposalsCreated: number;
    linksCreated: number;
    qualityFailures: number;
    reusedResearch: boolean;
    warnings: string[];
  } = {
    providerSummary: (campaign.providerSummary as ProviderSummary | null) ?? (await resolveActiveProvider()),
    auditRunId: null,
    auditIssues: 0,
    pagesAudited: 0,
    keywordsSeeded: 0,
    keywordsFoundGsc: 0,
    keywordsDiscoveredAi: 0,
    cannibalisationCount: 0,
    plansCreated: 0,
    draftsGenerated: 0,
    proposalsCreated: 0,
    linksCreated: 0,
    qualityFailures: 0,
    reusedResearch: Boolean(campaign.reusedFromId),
    warnings: [],
  };

  let completedCount = 0;
  let failedCount = 0;
  let skippedCount = 0;

  for (const task of campaign.tasks) {
    // Re-check interruption state before every single step
    const interrupted = await isInterrupted(campaignId);
    if (interrupted) {
      log(`Campaign ${interrupted.toLowerCase()} before step ${task.stepOrder} (${task.label}).`);
      await addLog(campaignId, "warn", `Stopped before "${task.label}" (${interrupted.toLowerCase()}).`, task.key);
      return { status: interrupted };
    }

    if (task.status === "SUCCEEDED" || task.status === "SKIPPED") {
      if (task.status === "SUCCEEDED") completedCount++;
      else skippedCount++;
      continue;
    }

    await db().seoCampaign.update({ where: { id: campaignId }, data: { currentStep: task.stepOrder } });
    await db().seoCampaignTask.update({
      where: { id: task.id },
      data: { status: "RUNNING", attempts: { increment: 1 }, startedAt: new Date(), error: null },
    });
    log(`[${task.stepOrder}/${campaign.totalSteps}] ${task.label}`);
    await addLog(campaignId, "info", `Started: ${task.label}`, task.key);

    try {
      const output = await executeStage(task.key as CampaignStageKey, campaignId, ctx, (m) => {
        log(m);
      });
      await db().seoCampaignTask.update({
        where: { id: task.id },
        data: { status: "SUCCEEDED", finishedAt: new Date(), output: output as never },
      });
      await addLog(campaignId, "success", `Completed: ${task.label}`, task.key, output);
      completedCount++;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (e instanceof AiNotConfigured || e instanceof QuotaDeferred) {
        ctx.warnings.push(`${task.label}: ${msg}`);
        await db().seoCampaignTask.update({
          where: { id: task.id },
          data: { status: "SKIPPED", finishedAt: new Date(), error: msg.slice(0, 1000) },
        });
        await addLog(campaignId, "warn", `Skipped (${e instanceof QuotaDeferred ? "quota deferred" : "AI not configured"}): ${msg}`, task.key);
        skippedCount++;
      } else {
        failedCount++;
        ctx.warnings.push(`${task.label} failed: ${msg}`);
        await db().seoCampaignTask.update({
          where: { id: task.id },
          data: { status: "FAILED", finishedAt: new Date(), error: msg.slice(0, 1000) },
        });
        await addLog(campaignId, "error", `Failed: ${msg}`, task.key);
      }
    }
  }

  const finalStatus = completedCount === 0 && failedCount > 0 ? "FAILED" : "COMPLETED";
  const summary = {
    completedTasks: completedCount,
    failedTasks: failedCount,
    skippedTasks: skippedCount,
    pagesAudited: ctx.pagesAudited,
    auditIssues: ctx.auditIssues,
    keywordsSeeded: ctx.keywordsSeeded,
    keywordsFoundGsc: ctx.keywordsFoundGsc,
    keywordsDiscoveredAi: ctx.keywordsDiscoveredAi,
    cannibalisationWarnings: ctx.cannibalisationCount,
    plansCreated: ctx.plansCreated,
    draftsGenerated: ctx.draftsGenerated,
    proposalsCreated: ctx.proposalsCreated,
    linksCreated: ctx.linksCreated,
    qualityFailures: ctx.qualityFailures,
    reusedResearch: ctx.reusedResearch,
    warnings: ctx.warnings.slice(0, 20),
    finishedAt: new Date().toISOString(),
  };

  await db().seoCampaign.update({
    where: { id: campaignId },
    data: {
      status: finalStatus,
      finishedAt: new Date(),
      summary: summary as never,
      providerSummary: ctx.providerSummary as never,
    },
  });

  await notify(
    failedCount > 0 ? "warning" : "info",
    `SEO Campaign ${finalStatus.toLowerCase()}: ${ctx.draftsGenerated} draft(s), ${ctx.proposalsCreated} fix proposal(s)`,
    `${completedCount} completed, ${skippedCount} skipped, ${failedCount} failed. Review results in SEO Engine.`,
  ).catch(() => {});

  log(`Campaign ${finalStatus}: ${completedCount} completed, ${skippedCount} skipped, ${failedCount} failed.`);
  return { status: finalStatus, ...summary };
}

async function executeStage(
  key: CampaignStageKey,
  campaignId: string,
  ctx: {
    providerSummary: ProviderSummary;
    auditRunId: string | null;
    auditIssues: number;
    pagesAudited: number;
    keywordsSeeded: number;
    keywordsFoundGsc: number;
    keywordsDiscoveredAi: number;
    cannibalisationCount: number;
    plansCreated: number;
    draftsGenerated: number;
    proposalsCreated: number;
    linksCreated: number;
    qualityFailures: number;
    reusedResearch: boolean;
    warnings: string[];
  },
  log: (m: string) => void,
): Promise<Record<string, unknown>> {
  switch (key) {
    case "load_config": {
      const [cmsPages, articles, keywords, overrides, meta, providerSummary] = await Promise.all([
        db().cmsPage.count(),
        db().article.count(),
        db().keyword.count({ where: { status: { notIn: ["IGNORED", "ARCHIVED"] } } }),
        db().pageOverride.count(),
        googleMeta().catch(() => ({ gscSite: null, ga4Property: null })),
        resolveActiveProvider(),
      ]);
      ctx.providerSummary = providerSummary;
      await db().seoCampaign.update({ where: { id: campaignId }, data: { providerSummary: providerSummary as never } });
      return {
        siteUrl: site.url,
        pillars: PILLARS.map((p) => ({ key: p.key, name: p.name, priority: p.priorityLabel, allocationPct: p.targetAllocationPct })),
        routesCount: routes.length,
        offeringsCount: offerings.length,
        cmsPages,
        existingArticles: articles,
        activeKeywords: keywords,
        pageOverrides: overrides,
        llmProvider: providerSummary.provider,
        llmModel: providerSummary.model,
        gscConnected: Boolean(meta.gscSite),
        ga4Connected: Boolean(meta.ga4Property),
      };
    }

    case "audit_pages": {
      const recentAudit = await db().auditRun.findFirst({
        where: { status: "DONE", startedAt: { gte: new Date(Date.now() - SIX_HOURS_MS) } },
        orderBy: { startedAt: "desc" },
        include: { _count: { select: { issues: true } } },
      });
      if (recentAudit) {
        ctx.auditRunId = recentAudit.id;
        ctx.pagesAudited = recentAudit.pagesCrawled;
        ctx.auditIssues = recentAudit._count.issues;
        return { reused: true, auditRunId: recentAudit.id, pagesCrawled: recentAudit.pagesCrawled, issues: recentAudit._count.issues };
      }
      try {
        const res = await runAudit(log);
        ctx.auditRunId = res.runId;
        ctx.pagesAudited = res.pages;
        ctx.auditIssues = res.issues;
        return { reused: false, auditRunId: res.runId, pagesCrawled: res.pages, issues: res.issues };
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        await addLog(campaignId, "warn", `Live crawl could not complete (${msg}). Falling back to route & content inventory check.`, "audit_pages");
        const inv = await inventory({ live: false });
        ctx.pagesAudited = inv.length;
        return { reused: false, fallback: "inventory", pagesInventoried: inv.length, warning: msg };
      }
    }

    case "keyword_research": {
      // 1. Ensure all three pillars' verified seed keywords exist (idempotent upsert)
      const seeds = allPillarSeedKeywords();
      let seeded = 0;
      for (const s of seeds) {
        const term = normTerm(s.term);
        const existing = await db().keyword.findUnique({ where: { term } });
        if (!existing) {
          await db().keyword.create({
            data: {
              term,
              isSeed: true,
              source: "strategy",
              cluster: s.cluster,
              priority: s.priority,
              targetPath: s.targetUrl,
              researchedAt: new Date(),
              needsVerification: claimReason(term) !== null,
              verificationNote: claimReason(term),
            },
          });
          seeded++;
        } else if (!existing.targetPath) {
          await db().keyword.update({ where: { id: existing.id }, data: { targetPath: s.targetUrl, isSeed: true } });
        }
      }
      ctx.keywordsSeeded = seeded;

      // 2. Real Search Console opportunities (measured data, zero AI quota)
      const gsc = await gscOpportunities(log).catch((e) => {
        ctx.warnings.push(`GSC opportunities skipped: ${e instanceof Error ? e.message : e}`);
        return { found: 0, created: 0, updated: 0, hasGsc: false };
      });
      ctx.keywordsFoundGsc = gsc.created;

      // 3. Rules + AI maintenance (dedupe & classify)
      const maintained = await maintainKeywords(log).catch((e) => {
        ctx.warnings.push(`Keyword maintenance partial: ${e instanceof Error ? e.message : e}`);
        return null;
      });

      // 4. LLM keyword expansion if provider connected and no fresh AI discovery within 24h
      let aiAdded = 0;
      let aiStatus = "skipped";
      if (ctx.providerSummary.configured) {
        const recentAiKw = await db().keyword.count({
          where: { source: "ai", createdAt: { gte: new Date(Date.now() - DAY_MS) } },
        });
        if (recentAiKw >= 15) {
          aiStatus = "reused_recent";
        } else {
          try {
            const disc = await discoverKeywords(seeds.slice(0, 12).map((s) => s.term));
            aiAdded = disc.added;
            aiStatus = "executed";
          } catch (e) {
            aiStatus = e instanceof QuotaDeferred ? "quota_deferred" : "provider_error";
            ctx.warnings.push(`AI keyword discovery: ${e instanceof Error ? e.message : e}`);
          }
        }
      } else {
        aiStatus = "no_llm_connected";
      }
      ctx.keywordsDiscoveredAi = aiAdded;

      return {
        pillarSeedsAdded: seeded,
        gscHasData: gsc.hasGsc,
        gscOpportunitiesCreated: gsc.created,
        aiStatus,
        aiSuggestionsAdded: aiAdded,
        maintained,
        dataAttribution: {
          measured: "Search Console queries & impressions (when connected)",
          thirdParty: "DataForSEO volume/difficulty/CPC (when connected)",
          aiSuggested: "LLM keyword expansion (no fabricated metrics)",
          seed: "Cognicsa 3-pillar target keyword strategy",
        },
      };
    }

    case "intent_analysis": {
      const kws = await db().keyword.findMany({
        where: { status: { notIn: ["IGNORED", "ARCHIVED"] } },
        select: { id: true, term: true, intent: true, targetPath: true, source: true },
        take: 1500,
      });
      let updated = 0;
      const byIntent: Record<string, number> = {};
      const byPillar: Record<PillarKey, number> = { academy: 0, software_embedded: 0, industrial_ai: 0 };

      for (const k of kws) {
        const pillar = classifyPillar(k.term, k.targetPath);
        byPillar[pillar]++;
        let intent = k.intent;
        if (!intent) {
          intent = heuristicIntent(k.term) ?? "informational";
          await db().keyword.update({ where: { id: k.id }, data: { intent } });
          updated++;
        }
        byIntent[intent] = (byIntent[intent] ?? 0) + 1;
      }
      return { totalActiveKeywords: kws.length, intentUpdated: updated, byIntent, byPillar };
    }

    case "keyword_mapping": {
      const kws = await db().keyword.findMany({
        where: { status: { notIn: ["IGNORED", "ARCHIVED"] } },
        select: { id: true, term: true, targetPath: true, intent: true, cluster: true, priority: true },
        take: 1500,
      });
      let mapped = 0;
      for (const k of kws) {
        if (!k.targetPath) {
          const pillar = classifyPillar(k.term);
          const mapping = mapKeywordToTargetUrl(k.term, pillar);
          await db().keyword.update({
            where: { id: k.id },
            data: { targetPath: mapping.targetUrl, priority: k.priority ?? (pillar === "academy" ? 1 : pillar === "software_embedded" ? 2 : 3) },
          });
          k.targetPath = mapping.targetUrl;
          mapped++;
        }
      }
      const cannibalisation = detectCannibalisation(kws);
      ctx.cannibalisationCount = cannibalisation.length;
      return {
        keywordsChecked: kws.length,
        newlyMapped: mapped,
        cannibalisationWarnings: cannibalisation.slice(0, 15),
        totalCannibalisationWarnings: cannibalisation.length,
      };
    }

    case "content_gaps": {
      const [existingPlans, existingArticles, kws] = await Promise.all([
        db().contentPlan.findMany({ select: { topic: true, status: true, keywordId: true }, take: 500 }),
        db().article.findMany({ select: { title: true, targetKeyword: true, status: true }, take: 500 }),
        db().keyword.findMany({
          where: { status: { notIn: ["IGNORED", "ARCHIVED"] }, needsVerification: false },
          orderBy: [{ priority: "asc" }, { score: { sort: "desc", nulls: "last" } }],
          take: 100,
        }),
      ]);
      const seenTopics = [...existingPlans.map((p) => p.topic), ...existingArticles.map((a) => a.title)];
      const seenKeywords = new Set(existingArticles.map((a) => (a.targetKeyword ?? "").toLowerCase()).filter(Boolean));
      const plannedKwIds = new Set(existingPlans.map((p) => p.keywordId).filter(Boolean));
      const validCats = new Set(categories.map((c) => c.slug as string));

      // Respect 60/25/15 priority: up to 3 Academy, 1 Software & Embedded, 1 Industrial AI gaps per campaign run
      const quota: Record<PillarKey, number> = { academy: 3, software_embedded: 1, industrial_ai: 1 };
      const added: { topic: string; pillar: PillarKey; targetUrl: string }[] = [];

      for (const kw of kws) {
        if (seenKeywords.has(kw.term.toLowerCase()) || plannedKwIds.has(kw.id)) continue;
        const pillar = classifyPillar(kw.term, kw.targetPath);
        if (quota[pillar] <= 0) continue;
        const mapping = mapKeywordToTargetUrl(kw.term, pillar);
        const topic =
          pillar === "academy"
            ? `Complete Guide: ${kw.term.replace(/\b\w/g, (c) => c.toUpperCase())}`
            : `${kw.term.replace(/\b\w/g, (c) => c.toUpperCase())}: Architecture, Implementation & Best Practices`;
        if (seenTopics.some((t) => similarTopic(t, topic))) continue;

        const category = pillar === "academy"
          ? (validCats.has("ai-careers") ? "ai-careers" : categories[0].slug)
          : pillar === "software_embedded"
            ? (validCats.has("engineering") ? "engineering" : categories[0].slug)
            : (validCats.has("industry-ai") ? "industry-ai" : categories[0].slug);

        await db().contentPlan.create({
          data: {
            keywordId: kw.id,
            topic: topic.slice(0, 190),
            angle: `Actionable, accurate guide supporting ${mapping.targetUrl} (${pillar}). Avoids thin duplicate pages and unverified claims.`,
            category,
            courseSlug: mapping.courseSlug,
            priority: pillar === "academy" ? 1 : pillar === "software_embedded" ? 2 : 3,
            source: `campaign:${campaignId}`,
            status: "PLANNED",
          },
        });
        seenTopics.push(topic);
        quota[pillar]--;
        added.push({ topic, pillar, targetUrl: mapping.targetUrl });
      }
      ctx.plansCreated = added.length;
      return {
        newPlansCreated: added.length,
        plans: added,
        existingPendingPlans: existingPlans.filter((p) => p.status === "PLANNED").length,
      };
    }

    case "generate_content": {
      if (!ctx.providerSummary.configured) {
        throw new AiNotConfigured("No LLM provider is connected. Connect an AI provider in Advanced Settings → AI Providers to generate drafts.");
      }

      const cap = automationConfig().maxDraftsPerWeek ?? 10;
      const recentAiDrafts = await db().article.count({
        where: { source: "AI", createdAt: { gte: new Date(Date.now() - 7 * DAY_MS) } },
      });
      const remaining = Math.max(0, Math.min(2, cap - recentAiDrafts)); // Generate up to 2 high-quality drafts per click to stay safe on tokens/rate limits
      if (remaining === 0) {
        return { drafted: 0, reason: `Weekly AI draft limit reached (${recentAiDrafts}/${cap}). No extra drafts created.` };
      }

      const plans = await db().contentPlan.findMany({
        where: { status: "PLANNED" },
        include: { keyword: true },
        orderBy: [{ priority: "asc" }, { createdAt: "asc" }],
        take: remaining,
      });

      const generated: { articleId: string; title: string; pillar: PillarKey; targetUrl: string; qualityScore: number | null }[] = [];
      const errors: string[] = [];

      for (const plan of plans) {
        const interrupted = await isInterrupted(campaignId);
        if (interrupted) break;
        try {
          const article = await generateArticle(plan.id, log);
          const pillar = classifyPillar(`${plan.topic} ${plan.keyword?.term ?? ""}`, plan.keyword?.targetPath);
          const mapping = mapKeywordToTargetUrl(plan.keyword?.term ?? plan.topic, pillar);
          const q = article.qualityReport as { score?: number; passed?: boolean } | null;

          await db().seoCampaignDraft.create({
            data: {
              campaignId,
              pillar,
              targetKeyword: plan.keyword?.term ?? null,
              searchIntent: plan.keyword?.intent ?? "informational",
              targetUrl: mapping.targetUrl,
              contentType: "article",
              articleId: article.id,
              provider: ctx.providerSummary.provider,
              model: ctx.providerSummary.model,
              qualityScore: q?.score ?? null,
              qualityPassed: q?.passed ?? null,
              duplicateCheck: { checked: true, duplicate: false } as never,
              auditResult: (q ?? undefined) as never,
              approvalStatus: "IN_REVIEW",
            },
          });
          generated.push({ articleId: article.id, title: article.title, pillar, targetUrl: mapping.targetUrl, qualityScore: q?.score ?? null });
          ctx.draftsGenerated++;
        } catch (e) {
          const msg = e instanceof Error ? e.message : String(e);
          errors.push(`${plan.topic}: ${msg}`);
          ctx.warnings.push(`Draft failed (${plan.topic}): ${msg}`);
        }
      }

      return { drafted: generated.length, generated, errors, weeklyBudgetRemaining: Math.max(0, cap - recentAiDrafts - generated.length) };
    }

    case "onpage_seo": {
      if (!ctx.auditRunId) {
        return { proposalsCreated: 0, note: "No recent crawl audit available to propose metadata fixes from." };
      }
      const issues = await db().auditIssue.findMany({
        where: {
          runId: ctx.auditRunId,
          code: { in: ["TITLE_MISSING", "TITLE_LONG", "DESC_MISSING", "DESC_SHORT", "DESC_LONG", "META_MISSING"] },
        },
        take: 15,
      });
      if (!issues.length) {
        return { proposalsCreated: 0, note: "No title or meta description issues found in the latest audit." };
      }
      const existingPending = new Set(
        (await db().seoProposal.findMany({ where: { status: "PENDING" }, select: { path: true, field: true } })).map((p) => `${p.path}:${p.field}`),
      );
      let created = 0;

      for (const issue of issues) {
        const path = issue.url.replace(/^https?:\/\/[^/]+/i, "").replace(/[?#].*$/, "") || "/";
        const field = issue.code.startsWith("TITLE") ? "title" : "description";
        if (existingPending.has(`${path}:${field}`)) continue;
        if (!ctx.providerSummary.configured) continue;

        try {
          const pillar = classifyPillar("", path);
          const aiFix = await llmJson<{ proposed: string; rationale: string }>(
            "audit",
            `Suggest an improved SEO ${field} for the Cognicsa page "${path}" (pillar: ${pillar}).
Current issue: ${issue.message}
Rules:
- ${field === "title" ? "50-60 characters max" : "130-155 characters max"}.
- Natural English, accurate to Cognicsa (Bangalore). No keyword stuffing, no unverified guarantees or placement claims.
Return JSON: {"proposed":"...","rationale":"..."}`,
            { purpose: "onpage_proposal" },
          );
          if (!aiFix.proposed?.trim()) continue;
          const prop = await db().seoProposal.create({
            data: {
              path,
              field,
              proposed: aiFix.proposed.trim().slice(0, field === "title" ? 70 : 180),
              rationale: (aiFix.rationale || issue.message).slice(0, 400),
              origin: "AUDIT",
              status: "PENDING",
            },
          });
          await db().seoCampaignDraft.create({
            data: {
              campaignId,
              pillar,
              targetUrl: path,
              contentType: "meta_proposal",
              proposalId: prop.id,
              provider: ctx.providerSummary.provider,
              model: ctx.providerSummary.model,
              approvalStatus: "IN_REVIEW",
              auditResult: { issueCode: issue.code, message: issue.message } as never,
            },
          });
          existingPending.add(`${path}:${field}`);
          created++;
          ctx.proposalsCreated++;
        } catch (e) {
          ctx.warnings.push(`Metadata proposal failed for ${path}: ${e instanceof Error ? e.message : e}`);
        }
      }
      return { issuesChecked: issues.length, proposalsCreated: created };
    }

    case "internal_links": {
      const created = await generateLinkSuggestions();
      ctx.linksCreated = created;
      return { newLinkSuggestions: created };
    }

    case "technical_seo": {
      const [ix, host] = await Promise.all([
        indexingReport().catch(() => null),
        hostCheck().catch(() => null),
      ]);
      return {
        indexedPerGoogle: ix?.indexed ?? null,
        totalImportantUrls: ix?.total ?? null,
        notIndexed: ix?.notIndexed ?? null,
        notChecked: ix?.notChecked ?? null,
        sitemapOk: host?.sitemapOk ?? null,
        sitemapUrls: host?.sitemapUrls ?? null,
        hostProblems: host?.problems?.length ?? null,
        problems: host?.problems?.slice(0, 5) ?? [],
      };
    }

    case "save_drafts": {
      const drafts = await db().seoCampaignDraft.findMany({ where: { campaignId, contentType: "article" } });
      const titles = await existingTitles();
      let passed = 0;
      let failed = 0;
      for (const d of drafts) {
        if (!d.articleId) continue;
        const a = await db().article.findUnique({ where: { id: d.articleId } });
        if (!a) continue;
        let q = a.qualityReport as { score?: number; passed?: boolean; checks?: unknown[] } | null;
        if (!q) {
          q = await checkQuality(
            {
              title: a.title,
              metaTitle: a.metaTitle ?? undefined,
              description: a.description,
              intro: a.intro,
              sections: a.sections as never,
              faqs: (a.faqs as never) ?? undefined,
              targetKeyword: a.targetKeyword,
            },
            { sourced: Array.isArray(a.sources) && a.sources.length > 0, existingTitles: titles.filter((t) => t !== a.title), useLlm: false },
          );
          await db().article.update({ where: { id: a.id }, data: { qualityReport: q as never } });
        }
        const ok = q.passed !== false;
        if (ok) passed++;
        else {
          failed++;
          ctx.qualityFailures++;
          await addLog(campaignId, "warn", `Quality check flagged "${a.title}" (${q.score ?? 0}/100). Kept in review queue — will not auto-publish.`, "save_drafts");
        }
        await db().seoCampaignDraft.update({
          where: { id: d.id },
          data: {
            qualityScore: q.score ?? null,
            qualityPassed: ok,
            approvalStatus: a.status,
            publishedUrl: a.status === "PUBLISHED" ? `/blog/${a.slug}` : null,
          },
        });
      }
      return { draftsVerified: drafts.length, passed, flagged: failed };
    }

    case "generate_report": {
      const to = new Date();
      const from = new Date(to.getTime() - 28 * DAY_MS);
      const data = await buildReport(from, to);
      const enriched = {
        ...data,
        campaign: {
          id: campaignId,
          pagesAudited: ctx.pagesAudited,
          auditIssues: ctx.auditIssues,
          keywordsSeeded: ctx.keywordsSeeded,
          keywordsFoundGsc: ctx.keywordsFoundGsc,
          keywordsDiscoveredAi: ctx.keywordsDiscoveredAi,
          cannibalisationWarnings: ctx.cannibalisationCount,
          plansCreated: ctx.plansCreated,
          draftsGenerated: ctx.draftsGenerated,
          proposalsCreated: ctx.proposalsCreated,
          linksCreated: ctx.linksCreated,
          qualityFailures: ctx.qualityFailures,
          warnings: ctx.warnings,
        },
      };
      const report = await db().report.create({
        data: { kind: "campaign", periodFrom: from, periodTo: to, data: enriched as never },
      });
      await db().seoCampaign.update({ where: { id: campaignId }, data: { reportId: report.id } });
      return { reportId: report.id, nextActionsCount: data.nextActions.length };
    }
  }
}
