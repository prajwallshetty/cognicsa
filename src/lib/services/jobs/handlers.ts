import "server-only";
import { indexingSyncJob, brandAnalysisJob, socialReportJob, servicePerformanceJob } from "@/lib/seo/visibility-jobs";
import { automationConfig } from "@/lib/services/system/automation-config";
import { db } from "@/lib/prisma";
import { credentialStatus, getSecret, recordTest, type CredentialProvider } from "@/lib/credentials";
import { llmJson } from "@/lib/integrations/ai/run";
import { isProvider } from "@/lib/integrations/ai/run";
import { testProvider } from "@/lib/integrations/ai/providers";
import { googleMeta, recordIntegrationError, syncGa4, syncGa4Breakdowns, syncGa4Pages, syncGscBreakdowns, syncSearchConsole } from "@/lib/integrations/google/google";
import { bust } from "@/lib/services/growth/cache";

const daysOf = (p: Record<string, unknown>) => Math.min(480, Math.max(1, Math.round(Number(p.days)) || 28));
import { clusterKeywords, discoverKeywords, recommendTopics, suggestForPages } from "@/lib/seo/keywords";
import { generateArticle } from "@/lib/seo/content";
import { runAudit } from "@/lib/seo/audit";
import { pageSpeedScan } from "@/lib/seo/pagespeed";
import { generateLinkSuggestions } from "@/lib/seo/links";
import { buildReport } from "@/lib/seo/reports";
import { testProviderKey } from "@/lib/seo/providers";
import { notify } from "./notify";
import { gscOpportunities, maintainKeywords, seedStrategy } from "@/lib/seo/keyword-engine";
import { briefPendingPlans, contentGapAnalysis } from "@/lib/seo/content-engine";
import { maintenanceCheck, quotaHousekeeping } from "@/lib/seo/maintenance";
import { buildOpsReport, type OpsReport } from "@/lib/seo/ops-reports";
import { runDailyMonitor } from "@/lib/services/growth/brain";
import { measureDue } from "@/lib/services/growth/measure";
import { scoreKeywords } from "@/lib/services/growth/keyword-score";
import { scanArticles } from "@/lib/services/growth/refresh";
import { scanCompetitors } from "@/lib/services/growth/competitors";
import { blogReport, discoverTopics, draftRun, draftTopic, getBlogSettings, publishDue, rescoreTopics, researchRun, researchTopic } from "@/lib/blog-engine/engine";
import { runCampaignWorker } from "@/lib/seo/campaign-orchestrator";

export type Handler = (payload: Record<string, unknown>, log: (m: string) => void) => Promise<unknown>;

export async function getWeeklyDrafts(): Promise<number> {
  const s = await db().setting.findUnique({ where: { key: "seo" } });
  const n = Number((s?.value as { weeklyDrafts?: number } | undefined)?.weeklyDrafts ?? 2);
  return Math.max(0, Math.min(10, automationConfig().maxDraftsPerWeek ?? 10, n));
}

async function declining(log: (m: string) => void) {
  const now = Date.now();
  const cur = new Date(now - 28 * 86_400_000), prev = new Date(now - 56 * 86_400_000);
  const [a, b] = await Promise.all([
    db().gscRow.groupBy({ by: ["page"], where: { date: { gte: cur } }, _sum: { clicks: true } }),
    db().gscRow.groupBy({ by: ["page"], where: { date: { gte: prev, lt: cur } }, _sum: { clicks: true } }),
  ]);
  const now_ = new Map(a.map((r) => [r.page, r._sum.clicks ?? 0]));
  const list = b
    .map((r) => ({ page: r.page, before: r._sum.clicks ?? 0, after: now_.get(r.page) ?? 0 }))
    .filter((r) => r.before >= 5 && r.after < r.before * 0.8)
    .sort((x, y) => y.before - y.after - (x.before - x.after))
    .slice(0, 25);
  await db().setting.upsert({ where: { key: "declining" }, create: { key: "declining", value: list as never }, update: { value: list as never } });
  log(`${list.length} declining pages`);
  return list;
}

/** Scheduled blog jobs stop while the engine is paused; jobs started by a person (payload.manual) still run. */
const blogJob = (run: Handler): Handler => async (p, log) => {
  if (!p.manual && (await getBlogSettings()).paused) { log("Trending blog automation is paused"); return "paused"; }
  return run(p, log);
};

export const handlers: Record<string, Handler> = {
  blog_discovery: blogJob((_p, log) => discoverTopics(log)),
  blog_scoring: blogJob((_p, log) => rescoreTopics(log)),
  blog_research: blogJob(async (p, log) => (typeof p.topicId === "string" ? void (await researchTopic(p.topicId, log)) : researchRun(log))),
  blog_drafts: blogJob(async (p, log) => {
    if (typeof p.topicId !== "string") return draftRun(log);
    const t = await db().blogTopic.findUniqueOrThrow({ where: { id: p.topicId } });
    if (t.status !== "RESEARCHED") await researchTopic(t.id, log);
    await draftTopic(t.id, log);
  }),
  blog_publish: blogJob((_p, log) => publishDue(log)),
  blog_weekly_report: blogJob(async (_p, log) => void (await blogReport(log))),

  async gsc_sync(p, log) {
    const meta = await googleMeta();
    if (!meta.gscSite) throw new Error("Search Console is not connected or no property is selected.");
    try {
      const r = await syncSearchConsole(daysOf(p));
      const b = await syncGscBreakdowns(daysOf(p)).catch((e) => { log(`Country/device breakdown failed: ${e instanceof Error ? e.message : e}`); return null; });
      if (b) log(`Breakdowns: ${JSON.stringify(b)}`);
      bust("analytics");
      log(`Synced ${r.days} days, ${r.rows} query/page rows`);
      return r;
    } catch (e) {
      await recordIntegrationError("gsc", e instanceof Error ? e.message : String(e));
      throw e;
    }
  },
  async ga4_sync(p, log) {
    const meta = await googleMeta();
    if (!meta.ga4Property) throw new Error("GA4 is not connected or no property is selected.");
    try {
      const r = await syncGa4(daysOf(p));
      const pg = await syncGa4Pages(daysOf(p)).catch((e) => { log(`GA4 page report failed: ${e instanceof Error ? e.message : e}`); return { rows: 0 }; });
      const bd = await syncGa4Breakdowns(daysOf(p)).catch((e) => { log(`GA4 breakdowns failed: ${e instanceof Error ? e.message : e}`); return null; });
      if (bd) log(`Breakdowns: ${JSON.stringify(bd.rows)}${bd.errors.length ? ` · partial: ${bd.errors.join("; ")}` : ""}`);
      bust("analytics");
      log(`Synced ${r.days} days, ${pg.rows} page-days`);
      return r;
    } catch (e) {
      await recordIntegrationError("ga4", e instanceof Error ? e.message : String(e));
      throw e;
    }
  },
  async failed_jobs_check(_p, log) {
    const dead = await db().job.findMany({ where: { status: "DEAD", finishedAt: { gte: new Date(Date.now() - 86_400_000) } } });
    log(`${dead.length} jobs failed in the last 24h`);
    if (dead.length) await notify("warning", `${dead.length} automation job(s) failed in the last 24 hours`, dead.map((d) => `${d.type}: ${d.lastError}`).join("\n"));
    return { failed: dead.length };
  },
  async integration_health(_p, log) {
    const problems: string[] = [];
    for (const c of await credentialStatus()) {
      if (!c.connected) continue;
      let ok = true, err: string | undefined;
      if (isProvider(c.provider)) {
        const key = await getSecret(c.provider);
        const r = key ? await testProvider(c.provider, key) : { ok: false as const, error: "Key unreadable (encryption key changed?)" };
        ok = r.ok; err = r.ok ? undefined : r.error;
        await recordTest(c.provider, ok, err, r.ok ? { models: r.models } : undefined);
      } else if (c.provider === "dataforseo" || c.provider === "tavily") {
        const r = await testProviderKey(c.provider);
        ok = r.ok; err = r.ok ? undefined : r.error;
        await recordTest(c.provider as CredentialProvider, ok, err);
      } else if (c.provider === "google") {
        try { await googleMeta(); await (await import("@/lib/integrations/google/google")).listProperties(); await recordTest("google", true); } catch (e) { ok = false; err = e instanceof Error ? e.message : String(e); await recordTest("google", false, err); }
      }
      log(`${c.label}: ${ok ? "OK" : `FAILED — ${err}`}`);
      if (!ok) problems.push(`${c.label}: ${err}`);
    }
    if (problems.length) await notify("warning", "Integration health problems", problems.join("\n"));
    return { problems: problems.length };
  },
  async keyword_discovery(_p, log) {
    if (!(await db().keyword.count({ where: { isSeed: true } }))) await seedStrategy(log);
    const r = await discoverKeywords();
    await clusterKeywords();
    log(`Added ${r.added} keywords (${r.enriched} with provider metrics)`);
    return r;
  },
  async content_recommendations(_p, log) {
    const n = await recommendTopics(8);
    log(`Planned ${n} topics`);
    return { planned: n };
  },
  async draft_articles(p, log) {
    const count = Number(p.count ?? (await getWeeklyDrafts()));
    if (count <= 0) return "Weekly drafting is set to 0";
    const plans = await db().contentPlan.findMany({ where: { status: "PLANNED" }, orderBy: { createdAt: "asc" }, take: count });
    if (!plans.length) return "No planned topics to draft. Run content recommendations first.";
    let ok = 0;
    const errors: string[] = [];
    for (const plan of plans) {
      try { await generateArticle(plan.id, log); ok++; } catch (e) { errors.push(`${plan.topic}: ${e instanceof Error ? e.message : e}`); log(`Failed: ${errors.at(-1)}`); }
    }
    if (ok) await notify("info", `${ok} article draft(s) are waiting for review`, "Open SEO Engine → Content to review them. Nothing is published automatically.");
    if (!ok && errors.length) throw new Error(errors.join(" | "));
    return { drafted: ok, failed: errors.length };
  },
  async pagespeed_scan(_p, log) {
    const r = await pageSpeedScan(log);
    if (r.ok === 0 && r.failed > 0) throw new Error("PageSpeed Insights returned no results (see the log). Check the key and quota.");
    return r;
  },
  async site_crawl(_p, log) {
    const r = await runAudit(log);
    return r;
  },
  async link_suggestions(_p, log) {
    const n = await generateLinkSuggestions();
    log(`${n} new suggestions`);
    return { created: n };
  },
  async monthly_report(_p) {
    const to = new Date(), from = new Date(to.getTime() - 28 * 86_400_000);
    const data = await buildReport(from, to);
    const r = await db().report.create({ data: { kind: "monthly", periodFrom: from, periodTo: to, data: data as never } });
    await notify("info", "Monthly SEO report is ready", "Open SEO Engine → Reports to download it as PDF or CSV.");
    return { reportId: r.id };
  },
  async declining_pages(_p, log) {
    return { declining: (await declining(log)).length };
  },
  async content_updates(_p, log) {
    const list = await declining(log);
    if (!list.length) return "No declining pages";
    const recs = await llmJson<{ items: { page: string; recommendation: string }[] }>("research", `These pages of an AI training academy lost organic clicks (28 days vs the previous 28). For each, give one specific, practical content-refresh recommendation. Do not invent causes as facts.\n${JSON.stringify(list)}\nReturn JSON {"items":[{"page":"...","recommendation":"..."}]}`, { purpose: "content_updates" }).catch(() => null);
    const merged = list.map((l) => ({ ...l, recommendation: recs?.items.find((i) => i.page === l.page)?.recommendation ?? null }));
    await db().setting.upsert({ where: { key: "declining" }, create: { key: "declining", value: merged as never }, update: { value: merged as never } });
    return { recommended: merged.filter((m) => m.recommendation).length };
  },
  async technical_review(_p, log) {
    const prev = await db().auditRun.findFirst({ where: { status: "DONE" }, orderBy: { startedAt: "desc" } });
    const r = await runAudit(log);
    const total = (prev?.summary as Record<string, number> | null) ? Object.values(prev!.summary as Record<string, number>).reduce((a, b) => a + b, 0) : null;
    await notify(r.issues > (total ?? Infinity) ? "warning" : "info", `Technical SEO review: ${r.issues} issues across ${r.pages} pages`, total == null ? undefined : `Previously ${total} issues.`);
    return r;
  },
  async daily_monitor(_p, log) {
    const r = await runDailyMonitor(log);
    return `${r.created} new, ${r.prepared} prepared, ${r.autoExecuted} auto-executed, ${r.measured} measured`;
  },
  async measure_results(_p, log) {
    const r = await measureDue(log);
    return `${r.measured} actions, ${r.experiments} experiments evaluated`;
  },
  async keyword_scoring(_p, log) {
    const r = await scoreKeywords(log);
    return typeof r === "number" ? `${r} keywords scored` : r;
  },
  async content_refresh_scan(_p, log) {
    const r = await scanArticles(log);
    return typeof r === "number" ? `${r} articles reviewed` : r;
  },
  async competitor_scan(_p, log) {
    const r = await scanCompetitors(log);
    return `${r.crawled} sites crawled, ${r.topics} topics added`;
  },

  async quota_housekeeping(_p, log) { return quotaHousekeeping(log); },
  async keyword_maintenance(_p, log) {
    if (!(await db().keyword.count())) await seedStrategy(log);
    return maintainKeywords(log);
  },
  async keyword_opportunities(_p, log) { return gscOpportunities(log); },
  // On-demand only (started from the Keywords page; not scheduled): maps untargeted keywords to existing pages with one Groq call.
  async keyword_page_mapping() { return `${await suggestForPages()} keyword(s) mapped to existing pages.`; },
  async content_gap_analysis(_p, log) {
    const g = await contentGapAnalysis(log);
    const briefs = await briefPendingPlans(3, log);
    return { ...g, briefs };
  },
  async indexing_sync(_p, log) { return indexingSyncJob(log); },
  async brand_query_analysis(_p, log) { return brandAnalysisJob(log); },
  async social_referral_report(_p, log) { return socialReportJob(log); },
  async service_page_analysis(_p, log) { return servicePerformanceJob(log); },
  async seo_maintenance(_p, log) { return maintenanceCheck(log); },
  async daily_report(_p, log) { return saveOps("daily", log); },
  async weekly_report(_p, log) { return saveOps("weekly", log, true); },
  async executive_report(_p, log) { return saveOps("executive", log, true); },
  async seo_campaign(p, log) {
    const campaignId = typeof p.campaignId === "string" ? p.campaignId : "";
    if (!campaignId) throw new Error("Missing campaignId in seo_campaign job payload.");
    return runCampaignWorker(campaignId, log);
  },
};

async function saveOps(kind: OpsReport["kind"], log: (m: string) => void, narrative = false) {
  const data = await buildOpsReport(kind, { narrative });
  const r = await db().report.create({ data: { kind, periodFrom: new Date(data.period.from), periodTo: new Date(data.period.to), data: data as never } });
  log(`${data.title} saved${data.narrative ? ` (summary by ${data.narrative.provider})` : ""}`);
  if (kind !== "daily") await notify("info", `${data.title} is ready`, "Open SEO Engine → Reports to read or download it as PDF or CSV.");
  return { reportId: r.id };
}
