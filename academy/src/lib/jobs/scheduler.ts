import "server-only";
import { db } from "@/lib/db";
import { enqueue } from "./queue";

export type Cadence = "DAILY" | "WEEKLY" | "MONTHLY";

/** Every scheduled workflow. All start DISABLED; an administrator enables them. Times are UTC. */
export const workflows: { key: string; label: string; description: string; cadence: Cadence; weekday?: number }[] = [
  { key: "gsc_sync", label: "Synchronise Search Console data", description: "Pulls the latest clicks, impressions, queries and pages.", cadence: "DAILY" },
  { key: "ga4_sync", label: "Synchronise GA4 data", description: "Pulls sessions, organic sessions and key events.", cadence: "DAILY" },
  { key: "failed_jobs_check", label: "Check failed automation jobs", description: "Raises a notification for jobs that exhausted their retries.", cadence: "DAILY" },
  { key: "integration_health", label: "Monitor integration health", description: "Re-tests connected APIs and flags expired or failing connections.", cadence: "DAILY" },
  { key: "keyword_discovery", label: "Discover keyword opportunities", description: "Expands seed keywords and finds new related terms.", cadence: "WEEKLY", weekday: 1 },
  { key: "content_recommendations", label: "Generate content recommendations", description: "Turns keyword gaps into planned article topics.", cadence: "WEEKLY", weekday: 1 },
  { key: "draft_articles", label: "Draft articles for review", description: "Drafts the configured number of planned articles. Never publishes.", cadence: "WEEKLY", weekday: 2 },
  { key: "site_crawl", label: "Crawl the website", description: "Runs the full technical SEO audit.", cadence: "WEEKLY", weekday: 3 },
  { key: "link_suggestions", label: "Generate internal linking suggestions", description: "Proposes contextual links for approval.", cadence: "WEEKLY", weekday: 3 },
  { key: "monthly_report", label: "Generate monthly SEO report", description: "Builds the monthly performance report (PDF/CSV).", cadence: "MONTHLY" },
  { key: "declining_pages", label: "Identify declining pages", description: "Finds pages losing clicks versus the previous period.", cadence: "MONTHLY" },
  { key: "content_updates", label: "Recommend content updates", description: "Suggests refreshes for declining pages.", cadence: "MONTHLY" },
  { key: "technical_review", label: "Review technical SEO health", description: "Audits the site and summarises the health trend.", cadence: "MONTHLY" },
];

export function nextRun(a: { cadence: string; hour: number; weekday: number; monthDay: number }, from = new Date()) {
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
  for (const w of workflows) {
    await db().automation.upsert({ where: { key: w.key }, create: { key: w.key, cadence: w.cadence, weekday: w.weekday ?? 1, enabled: false }, update: {} });
  }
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
      await enqueue(a.key, (a.config as object) ?? {}, { automation: a.key });
      await db().automation.update({ where: { key: a.key }, data: { lastRunAt: now, nextRunAt: nextRun(a, now) } });
      queued++;
    }
  }
  return queued;
}
