import "server-only";
import { db } from "@/lib/prisma";
import { enqueue } from "./queue";

export type Cadence = "DAILY" | "WEEKLY" | "MONTHLY" | "INTERVAL";

/** Every scheduled workflow. All start DISABLED; an administrator enables them. Times are UTC. */
export const workflows: { key: string; label: string; description: string; cadence: Cadence; weekday?: number; hour?: number; everyMinutes?: number }[] = [
  { key: "gsc_sync", label: "Synchronise Search Console data", description: "Pulls the latest clicks, impressions, queries and pages.", cadence: "INTERVAL", everyMinutes: 360 },
  { key: "ga4_sync", label: "Synchronise GA4 data", description: "Pulls sessions, organic sessions and key events.", cadence: "INTERVAL", everyMinutes: 360 },
  { key: "indexing_sync", label: "Synchronise Google indexing status", description: "Checks host/sitemap/robots.txt consistency and asks Google (URL Inspection) about important pages whose last answer is older than a day. Capped per run and per day.", cadence: "DAILY", hour: 3 },
  { key: "brand_query_analysis", label: "Analyse brand search performance", description: "Splits stored Search Console queries into branded and non-branded and records a dated measurement. Uses no Google or AI quota.", cadence: "DAILY", hour: 6 },
  { key: "social_referral_report", label: "Report LinkedIn and Instagram referrals", description: "Summarises stored GA4 social visits and enquiries and records a dated measurement. Uses no Google or AI quota.", cadence: "WEEKLY", weekday: 1, hour: 7 },
  { key: "service_page_analysis", label: "Analyse service page coverage and performance", description: "Maps service areas to pages and records their Search Console and GA4 performance. Uses no Google or AI quota.", cadence: "WEEKLY", weekday: 2, hour: 6 },
  { key: "quota_housekeeping", label: "Quota & queue housekeeping", description: "Lifts expired provider pauses, releases jobs that were waiting for quota, clears expired cache. Uses no AI quota.", cadence: "INTERVAL", everyMinutes: 15 },
  { key: "keyword_maintenance", label: "Keyword maintenance", description: "Merges duplicates, classifies intent (rules first, then Groq), assigns primary/secondary roles and priorities, archives off-topic terms. Nothing is deleted.", cadence: "DAILY", hour: 1 },
  { key: "keyword_opportunities", label: "Keyword opportunities from Search Console", description: "Creates keyword records from real queries with low CTR or just off page one. Uses no AI quota.", cadence: "DAILY", hour: 4 },
  { key: "content_gap_analysis", label: "Content gap analysis & briefs", description: "Finds topics the site does not cover (Gemini + Tavily research), avoids duplicates, and writes briefs for planned topics.", cadence: "WEEKLY", weekday: 1 },
  { key: "seo_maintenance", label: "SEO maintenance checks", description: "Flags stalled automations, stale drafts and proposals, and integrations that need attention.", cadence: "DAILY", hour: 7 },
  { key: "daily_report", label: "Daily SEO report", description: "Summarises the last 24 hours from stored data.", cadence: "DAILY", hour: 8 },
  { key: "weekly_report", label: "Weekly SEO performance report", description: "Weekly performance, priorities and approvals from stored data.", cadence: "WEEKLY", weekday: 1, hour: 9 },
  { key: "executive_report", label: "Monthly executive SEO report", description: "Monthly executive report (PDF/CSV) from stored data.", cadence: "MONTHLY" },
  { key: "failed_jobs_check", label: "Check failed automation jobs", description: "Raises a notification for jobs that exhausted their retries.", cadence: "DAILY" },
  { key: "integration_health", label: "Monitor integration health", description: "Re-tests connected APIs and flags expired or failing connections.", cadence: "INTERVAL", everyMinutes: 30 },
  { key: "keyword_discovery", label: "Discover keyword opportunities", description: "Expands seed keywords and finds new related terms.", cadence: "WEEKLY", weekday: 1 },
  { key: "content_recommendations", label: "Generate content recommendations", description: "Turns keyword gaps into planned article topics.", cadence: "WEEKLY", weekday: 1 },
  { key: "draft_articles", label: "Draft articles for review", description: "Drafts the configured number of planned articles. Never publishes.", cadence: "WEEKLY", weekday: 2 },
  { key: "pagespeed_scan", label: "Measure Core Web Vitals (PageSpeed Insights)", description: "Runs PageSpeed Insights for the key pages and stores lab and field data separately.", cadence: "WEEKLY", weekday: 4 },
  { key: "site_crawl", label: "Crawl the website", description: "Runs the full technical SEO audit.", cadence: "DAILY", hour: 2 },
  { key: "link_suggestions", label: "Generate internal linking suggestions", description: "Proposes contextual links for approval.", cadence: "WEEKLY", weekday: 3 },
  { key: "daily_monitor", label: "SEO Brain: daily monitoring & action plan", description: "Runs the full improvement loop: detect opportunities from real data, prepare recommendations, measure earlier actions, update today's plan.", cadence: "DAILY", hour: 5 },
  { key: "measure_results", label: "Measure completed actions & experiments", description: "Evaluates actions and experiments whose measurement window has closed.", cadence: "DAILY", hour: 6 },
  { key: "keyword_scoring", label: "Score keyword opportunities", description: "Recomputes the opportunity score with measured / third-party / AI provenance.", cadence: "DAILY" },
  { key: "content_refresh_scan", label: "Scan published articles for refresh needs", description: "Finds outdated, thin or broken articles and gaps against real queries.", cadence: "DAILY" },
  { key: "competitor_scan", label: "Monitor competitor sites", description: "Reads public sitemaps/metadata of configured competitors (robots.txt respected).", cadence: "WEEKLY", weekday: 5 },
  { key: "monthly_report", label: "Generate monthly SEO report", description: "Builds the monthly performance report (PDF/CSV).", cadence: "MONTHLY" },
  { key: "declining_pages", label: "Identify declining pages", description: "Finds pages losing clicks versus the previous period.", cadence: "MONTHLY" },
  { key: "content_updates", label: "Recommend content updates", description: "Suggests refreshes for declining pages.", cadence: "MONTHLY" },
  { key: "technical_review", label: "Review technical SEO health", description: "Audits the site and summarises the health trend.", cadence: "MONTHLY" },
  { key: "blog_discovery", label: "Blog: discover topics", description: "Reads the configured feeds and a few news searches, groups them into evidence-backed topics and marks duplicates.", cadence: "DAILY", hour: 2 },
  { key: "blog_scoring", label: "Blog: rescore & deduplicate", description: "Recomputes topic scores and archives stale news topics (recoverable). Uses no AI quota.", cadence: "DAILY", hour: 3 },
  { key: "blog_research", label: "Blog: research selected topics", description: "Collects and cross-checks sources for approved and top-scoring topics.", cadence: "DAILY", hour: 4 },
  { key: "blog_drafts", label: "Blog: draft & quality-check", description: "Writes the configured number of drafts and runs the quality gate. Never publishes.", cadence: "DAILY", hour: 5 },
  { key: "blog_publish", label: "Blog: publish approved articles", description: "Publishes approved articles that are scheduled or in an auto-publish category.", cadence: "INTERVAL", everyMinutes: 30 },
  { key: "blog_weekly_report", label: "Blog: weekly report", description: "Counts topics, drafts, publications, provider use and measured performance.", cadence: "WEEKLY", weekday: 1, hour: 10 },
];

/** Lower runs first. Housekeeping and data syncs go ahead of AI-heavy and reporting work, so quota recovery is never queued behind a long job. */
export const priorityOf = (key: string) => (key === "quota_housekeeping" ? 1 : ["gsc_sync", "ga4_sync", "integration_health", "failed_jobs_check", "indexing_sync"].includes(key) ? 3 : key.endsWith("_report") ? 6 : ["draft_articles", "content_gap_analysis", "competitor_scan", "blog_drafts", "blog_research"].includes(key) ? 7 : 5);

export function nextRun(a: { cadence: string; hour: number; weekday: number; monthDay: number; everyMinutes?: number | null }, from = new Date()) {
  if (a.cadence === "INTERVAL") return new Date(from.getTime() + Math.max(5, a.everyMinutes ?? 360) * 60_000);
  const d = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate(), a.hour, 0, 0));
  if (a.cadence === "DAILY") {
    if (d <= from) d.setUTCDate(d.getUTCDate() + 1);
  } else if (a.cadence === "WEEKLY") {
    d.setUTCDate(d.getUTCDate() + ((a.weekday - d.getUTCDay() + 7) % 7));
    if (d <= from) d.setUTCDate(d.getUTCDate() + 7);
  } else {
    d.setUTCDate(Math.min(a.monthDay, 28));
    if (d <= from) {
      d.setUTCMonth(d.getUTCMonth() + 1);
      d.setUTCDate(Math.min(a.monthDay, 28));
    }
  }
  return d;
}

export async function ensureAutomations() {
  // createMany + skipDuplicates is race-safe when several requests call this at once.
  await db().automation.createMany({ data: workflows.map((w) => ({ key: w.key, cadence: w.cadence, weekday: w.weekday ?? 1, hour: w.hour ?? 3, everyMinutes: w.everyMinutes ?? null, enabled: false })), skipDuplicates: true });
}

/** Enqueues a job for each enabled automation that is due, then schedules its next run. */
export async function tickScheduler(now = new Date()) {
  const rows = await db().automation.findMany({ where: { enabled: true } });
  let queued = 0;
  for (const a of rows) {
    if (!a.nextRunAt) {
      await db().automation.update({ where: { key: a.key }, data: { nextRunAt: nextRun(a, now) } });
      continue;
    }
    if (a.nextRunAt <= now) {
      // Atomic claim: only the worker whose update matches the unchanged nextRunAt enqueues; the dedupeKey is a second guard.
      const claim = await db().automation.updateMany({ where: { key: a.key, nextRunAt: a.nextRunAt }, data: { lastRunAt: now, nextRunAt: nextRun(a, now) } });
      if (claim.count !== 1) continue;
      await enqueue(a.key, (a.config as object) ?? {}, { automation: a.key, dedupeKey: `${a.key}:${a.nextRunAt.toISOString()}`, priority: priorityOf(a.key) });
      queued++;
    }
  }
  return queued;
}
