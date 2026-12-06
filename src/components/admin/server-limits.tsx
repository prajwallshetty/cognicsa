import "server-only";
import { automationConfig, modeCeilingLabel } from "@/lib/services/system/automation-config";

type Topic = "scheduler" | "jobs" | "mode" | "ai" | "drafts";

/**
 * Shows the server-side guardrails (SEO_* environment variables) that apply to the settings on this page, so an
 * administrator can see why a value is capped. Renders nothing when none of them is set.
 */
export function ServerLimits({ topics }: { topics: Topic[] }) {
  const c = automationConfig();
  const env = (n: string) => Boolean(process.env[n]?.trim());
  const has = (t: Topic) => topics.includes(t);
  const items: string[] = [];
  if (has("scheduler")) {
    if (!c.enabled) items.push("Scheduled automations are paused (SEO_AUTOMATION_ENABLED=false). “Run now” still works.");
    if (c.intervalMinutes) items.push(`The scheduler does work at most every ${c.intervalMinutes} minute(s) (SEO_AUTOMATION_INTERVAL_MINUTES).`);
  }
  if (has("jobs") && (env("SEO_MAX_CONCURRENT_JOBS") || env("SEO_MAX_RETRIES") || env("SEO_JOB_TIMEOUT_SECONDS"))) {
    const retries = c.maxAttempts - 1;
    items.push(`Jobs: at most ${c.maxConcurrentJobs} at once, ${retries} ${retries === 1 ? "retry" : "retries"} after a failure, ${Math.round(c.jobTimeoutMs / 1000)} s timeout per attempt.`);
  }
  if (has("mode") && c.modeCeiling) items.push(`Highest mode allowed on this server: ${c.modeCeiling} — ${modeCeilingLabel[c.modeCeiling]} (SEO_AUTOMATION_MODE). Higher modes do not take effect here.`);
  if (has("ai")) {
    if (c.monthlyBudgetUsd != null) items.push(`AI spend is capped at $${c.monthlyBudgetUsd} per month (SEO_MONTHLY_BUDGET_USD); the stricter of this and the AI Control Centre limit applies. Only models with a price are counted.`);
    if (c.dailyTokenLimit != null) items.push(`AI usage is capped at ${c.dailyTokenLimit.toLocaleString("en-US")} tokens per UTC day (SEO_DAILY_TOKEN_LIMIT).`);
  }
  if (has("drafts") && c.maxDraftsPerWeek != null) items.push(`At most ${c.maxDraftsPerWeek} AI draft(s) in any 7 days, scheduled or manual (SEO_MAX_DRAFTS_PER_WEEK).`);
  if (!items.length && !c.problems.length) return null;
  return (
    <div data-server-limits className="mb-4 rounded-[10px] border border-line bg-mist p-3 text-xs text-muted">
      <strong className="font-semibold text-navy-900">Server limits</strong> <span className="text-subtle">(set in the hosting environment; they can only tighten the settings here)</span>
      {items.length > 0 && <ul className="mt-1 list-disc space-y-0.5 pl-5">{items.map((t) => <li key={t}>{t}</li>)}</ul>}
      {c.problems.length > 0 && <ul role="alert" className="mt-1 list-disc space-y-0.5 pl-5 text-danger">{c.problems.map((t) => <li key={t}>{t}</li>)}</ul>}
    </div>
  );
}
