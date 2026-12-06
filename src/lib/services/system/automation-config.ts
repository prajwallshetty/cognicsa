/**
 * Server-side guardrails for the SEO automation, read from environment variables. They sit ON TOP of what
 * administrators configure in the admin panel (which is stored in the database) and can only make things
 * stricter: a cap set here cannot be raised from the UI. Unset variables leave the admin settings in charge.
 *
 *   SEO_AUTOMATION_ENABLED          false = scheduled automations do not run (kill switch). "Run now" still works.
 *   SEO_AUTOMATION_INTERVAL_MINUTES minimum minutes between scheduler ticks that do work, however often cron calls.
 *   SEO_AUTOMATION_MODE             MANUAL | HYBRID | AUTONOMOUS: the highest autonomy mode the admin may use.
 *   SEO_MAX_CONCURRENT_JOBS         jobs running at once, across all workers.
 *   SEO_MAX_RETRIES                 retries after a failed attempt (attempts = retries + 1).
 *   SEO_JOB_TIMEOUT_SECONDS         an attempt running longer than this fails (and is retried).
 *   SEO_DAILY_TOKEN_LIMIT           AI tokens per UTC day, all providers.
 *   SEO_MONTHLY_BUDGET_USD          AI spend per calendar month (models with a price entered in the AI centre).
 *   SEO_MAX_DRAFTS_PER_WEEK         AI article drafts per rolling 7 days, scheduled or manual.
 */

type Num = { value: number | null; error?: string };

function num(name: string, opts: { min: number; max: number; int?: boolean }): Num {
  const raw = process.env[name]?.trim();
  if (!raw) return { value: null };
  const n = Number(raw);
  if (!Number.isFinite(n) || (opts.int && !Number.isInteger(n)) || n < opts.min || n > opts.max) {
    return { value: null, error: `${name} must be ${opts.int ? "a whole number" : "a number"} between ${opts.min} and ${opts.max}; ignored.` };
  }
  return { value: n };
}

export type ModeCeiling = 1 | 2 | 3;
const MODE_NAMES: Record<string, ModeCeiling> = { MANUAL: 1, RECOMMEND: 1, "1": 1, HYBRID: 2, "2": 2, AUTONOMOUS: 3, AUTO: 3, "3": 3 };
export const modeCeilingLabel: Record<ModeCeiling, string> = { 1: "MANUAL (monitor & recommend only)", 2: "HYBRID (prepare automatically, humans approve)", 3: "AUTONOMOUS (restricted automatic execution allowed)" };

export type AutomationConfig = {
  enabled: boolean;
  intervalMinutes: number | null;
  modeCeiling: ModeCeiling | null;
  maxConcurrentJobs: number;
  /** Attempts per job = retries + 1. */
  maxAttempts: number;
  jobTimeoutMs: number;
  dailyTokenLimit: number | null;
  monthlyBudgetUsd: number | null;
  maxDraftsPerWeek: number | null;
  /** Invalid values that were ignored. */
  problems: string[];
};

export function automationConfig(): AutomationConfig {
  const problems: string[] = [];
  const take = (r: Num) => (r.error && problems.push(r.error), r.value);

  const en = process.env.SEO_AUTOMATION_ENABLED?.trim().toLowerCase();
  if (en && !["true", "false", "1", "0", "yes", "no", "on", "off"].includes(en)) problems.push("SEO_AUTOMATION_ENABLED must be true or false; treated as true.");
  const enabled = !(en && ["false", "0", "no", "off"].includes(en));

  const m = process.env.SEO_AUTOMATION_MODE?.trim().toUpperCase();
  const modeCeiling = m ? (MODE_NAMES[m] ?? null) : null;
  if (m && !modeCeiling) problems.push("SEO_AUTOMATION_MODE must be MANUAL, HYBRID or AUTONOMOUS; ignored.");

  const retries = take(num("SEO_MAX_RETRIES", { min: 0, max: 10, int: true }));
  const timeout = take(num("SEO_JOB_TIMEOUT_SECONDS", { min: 30, max: 86_400, int: true }));

  return {
    enabled,
    intervalMinutes: take(num("SEO_AUTOMATION_INTERVAL_MINUTES", { min: 1, max: 1440, int: true })),
    modeCeiling,
    maxConcurrentJobs: take(num("SEO_MAX_CONCURRENT_JOBS", { min: 1, max: 20, int: true })) ?? 2,
    maxAttempts: (retries ?? 2) + 1,
    jobTimeoutMs: (timeout ?? 900) * 1000,
    dailyTokenLimit: take(num("SEO_DAILY_TOKEN_LIMIT", { min: 1, max: 1e10, int: true })),
    monthlyBudgetUsd: take(num("SEO_MONTHLY_BUDGET_USD", { min: 0, max: 1e7 })),
    maxDraftsPerWeek: take(num("SEO_MAX_DRAFTS_PER_WEEK", { min: 0, max: 100, int: true })),
    problems,
  };
}

/** The stricter of an admin-configured limit and an environment cap (null = no limit). */
export const stricter = (a: number | null | undefined, b: number | null | undefined) => (a == null ? (b ?? null) : b == null ? a : Math.min(a, b));
