import "server-only";
import { db } from "@/lib/prisma";
import { notify } from "./notify";
import { handlers } from "./handlers";
import { automationConfig } from "@/lib/services/system/automation-config";
import { QuotaDeferred } from "@/lib/integrations/ai/orchestrator";

type EnqueueOpts = { runAt?: Date; automation?: string; maxAttempts?: number; dedupeKey?: string; priority?: number };

export async function enqueue(type: string, payload: object = {}, opts: EnqueueOpts = {}) {
  try {
    return await db().job.create({ data: { type, payload: payload as never, runAt: opts.runAt ?? new Date(), automation: opts.automation, maxAttempts: opts.maxAttempts ?? automationConfig().maxAttempts, dedupeKey: opts.dedupeKey, priority: opts.priority ?? 5 } });
  } catch (e) {
    // Idempotency: the same dedupeKey never creates a second job.
    if ((e as { code?: string }).code === "P2002" && opts.dedupeKey) return db().job.findUniqueOrThrow({ where: { dedupeKey: opts.dedupeKey, priority: opts.priority ?? 5 } });
    throw e;
  }
}

const backoffMs = (attempt: number) => Math.min(60, 2 ** attempt) * 60_000; // 2, 4, 8, … minutes (max 60)

/** Runs one claimed job to completion, recording logs, retries and failure notifications. */
export async function runJob(id: string) {
  const job = await db().job.findUnique({ where: { id } });
  if (!job) return;
  const lines: string[] = [];
  const log = (m: string) => lines.push(`[${new Date().toISOString()}] ${m}`);
  const started = Date.now();
  try {
    const h = handlers[job.type];
    if (!h) throw new Error(`No handler registered for job type "${job.type}".`);
    log(`Started (attempt ${job.attempts + 1}/${job.maxAttempts})`);
    // SEO_JOB_TIMEOUT_SECONDS: an attempt that runs too long is failed (and retried). The handler cannot be
    // interrupted mid-call, but its result is discarded and the job is no longer reported as running.
    const timeoutMs = automationConfig().jobTimeoutMs;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const result = await Promise.race([
      h((job.payload as Record<string, unknown>) ?? {}, log),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`Timed out after ${Math.round(timeoutMs / 1000)} s (SEO_JOB_TIMEOUT_SECONDS).`)), timeoutMs); }),
    ]).finally(() => clearTimeout(timer));
    log(`Finished in ${((Date.now() - started) / 1000).toFixed(1)}s${result ? `: ${typeof result === "string" ? result : JSON.stringify(result)}` : ""}`);
    await db().job.update({ where: { id }, data: { status: "SUCCEEDED", finishedAt: new Date(), lastError: null, log: job.log + lines.join("\n") + "\n" } });
  } catch (e) {
    if (e instanceof QuotaDeferred) {
      // Not a failure: the provider has no capacity right now. Park the job until it does, without using a retry.
      log(`DEFERRED until ${e.retryAt.toISOString()} (${e.provider}): ${e.message}`);
      await db().job.update({ where: { id }, data: { status: "QUEUED", startedAt: null, runAt: e.retryAt, lastError: `Waiting for ${e.provider} capacity: ${e.message}`.slice(0, 1000), log: job.log + lines.join("\n") + "\n" } });
      return;
    }
    const msg = e instanceof Error ? e.message : String(e);
    log(`FAILED: ${msg}`);
    const attempts = job.attempts + 1;
    const dead = attempts >= job.maxAttempts;
    await db().job.update({
      where: { id },
      data: { status: dead ? "DEAD" : "QUEUED", attempts, lastError: msg.slice(0, 1000), runAt: dead ? job.runAt : new Date(Date.now() + backoffMs(attempts)), finishedAt: dead ? new Date() : null, log: job.log + lines.join("\n") + "\n" },
    });
    if (dead) await notify("error", `Automation job failed: ${job.type}`, `Failed after ${attempts} attempts.\n${msg}`);
  }
}

/**
 * Claims one due job atomically. Safe across concurrent workers: a transaction-scoped advisory lock serialises
 * claims, so at most SEO_MAX_CONCURRENT_JOBS jobs run at once and never two of the same type.
 */
async function claimOne(maxRunning: number): Promise<string | null> {
  try {
    return await db().$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('cognicsa_job_claim'))`;
      const claimed = await tx.$queryRaw<{ id: string }[]>`
        UPDATE "Job" SET status = 'RUNNING', "startedAt" = clock_timestamp()
        WHERE id = (SELECT j.id FROM "Job" j WHERE j.status = 'QUEUED' AND j."runAt" <= clock_timestamp()
          AND NOT EXISTS (SELECT 1 FROM "Job" r WHERE r.status = 'RUNNING' AND r.type = j.type)
          AND (SELECT count(*) FROM "Job" r WHERE r.status = 'RUNNING') < ${maxRunning}::int
          ORDER BY j.priority, j."runAt" LIMIT 1 FOR UPDATE SKIP LOCKED)
        RETURNING id`;
      return claimed[0]?.id ?? null;
    });
  } catch (e) {
    // The partial unique index "Job_one_running_per_type" is a second guard; leave the job for the next tick.
    if (/Job_one_running_per_type|23505|unique/i.test(String((e as Error).message))) return null;
    throw e;
  }
}

/** Runs up to `limit` due jobs, SEO_MAX_CONCURRENT_JOBS at a time. Also recovers jobs stuck in RUNNING. */
export async function processDueJobs(limit = 5) {
  const cfg = automationConfig();
  // A job still RUNNING well past the timeout belongs to a worker that died: put it back in the queue.
  const staleSeconds = Math.round(cfg.jobTimeoutMs / 1000) + 300;
  await db().$executeRaw`UPDATE "Job" SET status = 'QUEUED' WHERE status = 'RUNNING' AND "startedAt" < now() - make_interval(secs => ${staleSeconds}::int)`;
  let ran = 0, budget = limit;
  const worker = async () => {
    while (budget > 0) {
      budget--;
      const id = await claimOne(cfg.maxConcurrentJobs);
      if (!id) return;
      await runJob(id);
      ran++;
    }
  };
  await Promise.all(Array.from({ length: Math.min(cfg.maxConcurrentJobs, limit) }, worker));
  return ran;
}
