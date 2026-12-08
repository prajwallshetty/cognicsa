import "server-only";
import { db } from "@/lib/prisma";
import { gate, clearBlock, purgeExpiredCache } from "@/lib/integrations/ai/quota";
import { tavilyUsage } from "@/lib/integrations/ai/research";
import { getSecret } from "@/lib/credentials";
import { notify } from "@/lib/services/jobs/notify";
import { workflows } from "@/lib/services/jobs/scheduler";

type Log = (m: string) => void;

/** No AI calls. Keeps provider state honest and gets deferred work moving again as soon as capacity returns. */
export async function quotaHousekeeping(log: Log = () => {}) {
  const now = new Date();
  const expired = await db().providerState.findMany({ where: { blockedUntil: { lte: now } } });
  for (const s of expired) { await clearBlock(s.provider as never); log(`${s.provider}: pause expired, provider available again`); }
  const purged = await purgeExpiredCache();

  // Jobs parked for quota whose provider can run again now (e.g. a budget was raised or a pause was lifted) start immediately.
  const parked = await db().job.findMany({ where: { status: "QUEUED", runAt: { gt: now }, lastError: { startsWith: "Waiting for " } } });
  let released = 0;
  for (const j of parked) {
    const provider = (/^Waiting for (\w+) capacity/.exec(j.lastError ?? "") ?? [])[1] as "groq" | "gemini" | "tavily" | undefined;
    if (!provider) continue;
    const g = await gate(provider, { tokens: 2000, credits: provider === "tavily" ? 1 : 0 }, "normal", now);
    if (g.ok) { await db().job.update({ where: { id: j.id }, data: { runAt: now } }); released++; }
  }
  // Tavily's own usage figures, once an hour at most (the endpoint costs no credits).
  const st = await db().providerState.findUnique({ where: { provider: "tavily" } });
  const lim = st?.limits as { capturedAt?: string } | null;
  if ((await getSecret("tavily")) && (!lim?.capturedAt || Date.now() - Date.parse(lim.capturedAt) > 3_600_000)) await tavilyUsage();
  log(`Housekeeping: ${expired.length} pauses lifted, ${released} deferred job(s) released, ${purged} cache entries purged`);
  return { lifted: expired.length, released, purged };
}

/** Looks for work that has quietly stopped happening. Reports only; deletes and changes nothing. */
export async function maintenanceCheck(log: Log = () => {}) {
  const issues: string[] = [];
  const now = Date.now();
  const cadenceMs = (w: (typeof workflows)[number]) => (w.cadence === "INTERVAL" ? (w.everyMinutes ?? 360) * 60_000 : w.cadence === "DAILY" ? 86_400_000 : w.cadence === "WEEKLY" ? 7 * 86_400_000 : 31 * 86_400_000);
  for (const a of await db().automation.findMany({ where: { enabled: true } })) {
    const w = workflows.find((x) => x.key === a.key);
    if (!w || !a.lastRunAt) continue;
    if (now - a.lastRunAt.getTime() > cadenceMs(w) * 3 + 3_600_000) issues.push(`Automation "${w.label}" is enabled but has not been scheduled for ${Math.round((now - a.lastRunAt.getTime()) / 86_400_000)} day(s): is the cron endpoint being called?`);
  }
  const stuck = await db().job.count({ where: { status: "RUNNING", startedAt: { lt: new Date(now - 3_600_000) } } });
  if (stuck) issues.push(`${stuck} job(s) have been running for over an hour.`);
  const dead = await db().job.count({ where: { status: "DEAD", finishedAt: { gte: new Date(now - 7 * 86_400_000) } } });
  if (dead) issues.push(`${dead} job(s) failed permanently in the last 7 days.`);
  const oldReview = await db().article.count({ where: { status: "IN_REVIEW", updatedAt: { lt: new Date(now - 14 * 86_400_000) } } });
  if (oldReview) issues.push(`${oldReview} article draft(s) have waited more than 14 days for review.`);
  const oldProps = await db().seoProposal.count({ where: { status: "PENDING", createdAt: { lt: new Date(now - 30 * 86_400_000) } } });
  if (oldProps) issues.push(`${oldProps} metadata proposal(s) have been pending for over 30 days.`);
  const oldPlans = await db().contentPlan.count({ where: { status: "PLANNED", createdAt: { lt: new Date(now - 60 * 86_400_000) } } });
  if (oldPlans) issues.push(`${oldPlans} planned topic(s) are older than 60 days and have not been drafted (review or skip them).`);
  const blocked = await db().providerState.findMany({ where: { blockedUntil: { gt: new Date() } } });
  for (const b of blocked) issues.push(`${b.provider} is paused until ${b.blockedUntil!.toISOString().slice(0, 16)} UTC: ${b.blockReason}`);
  const bad = await db().providerState.findMany({ where: { consecutiveFailures: { gte: 3 } } });
  for (const b of bad) issues.push(`${b.provider} has failed ${b.consecutiveFailures} times in a row: ${b.lastError}`);
  await db().setting.upsert({ where: { key: "maintenance" }, create: { key: "maintenance", value: { at: new Date().toISOString(), issues } as never }, update: { value: { at: new Date().toISOString(), issues } as never } });
  if (issues.length) await notify("warning", `SEO maintenance: ${issues.length} item(s) need attention`, issues.join("\n"));
  log(issues.length ? issues.join("\n") : "No maintenance issues found");
  return { issues: issues.length };
}
