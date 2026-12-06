import "server-only";
import { db } from "@/lib/prisma";
import { notify } from "./notify";
import { handlers } from "./handlers";

type EnqueueOpts = { runAt?: Date; automation?: string; maxAttempts?: number; dedupeKey?: string };

export async function enqueue(type: string, payload: object = {}, opts: EnqueueOpts = {}) {
  try {
    return await db().job.create({ data: { type, payload: payload as never, runAt: opts.runAt ?? new Date(), automation: opts.automation, maxAttempts: opts.maxAttempts ?? 3, dedupeKey: opts.dedupeKey } });
  } catch (e) {
    // Idempotency: the same dedupeKey never creates a second job.
    if ((e as { code?: string }).code === "P2002" && opts.dedupeKey) return db().job.findUniqueOrThrow({ where: { dedupeKey: opts.dedupeKey } });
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
    const result = await h((job.payload as Record<string, unknown>) ?? {}, log);
    log(`Finished in ${((Date.now() - started) / 1000).toFixed(1)}s${result ? `: ${typeof result === "string" ? result : JSON.stringify(result)}` : ""}`);
    await db().job.update({ where: { id }, data: { status: "SUCCEEDED", finishedAt: new Date(), lastError: null, log: job.log + lines.join("\n") + "\n" } });
  } catch (e) {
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

/** Claims due jobs atomically (safe across concurrent workers) and runs them. Also recovers jobs stuck in RUNNING. */
export async function processDueJobs(limit = 5) {
  await db().$executeRaw`UPDATE "Job" SET status = 'QUEUED' WHERE status = 'RUNNING' AND "startedAt" < now() - interval '20 minutes'`;
  let ran = 0;
  while (ran < limit) {
    let claimed: { id: string }[];
    try {
      claimed = await db().$queryRaw<{ id: string }[]>`
        UPDATE "Job" SET status = 'RUNNING', "startedAt" = now()
        WHERE id = (SELECT j.id FROM "Job" j WHERE j.status = 'QUEUED' AND j."runAt" <= now()
          AND NOT EXISTS (SELECT 1 FROM "Job" r WHERE r.status = 'RUNNING' AND r.type = j.type)
          ORDER BY j."runAt" LIMIT 1 FOR UPDATE SKIP LOCKED)
        RETURNING id`;
    } catch (e) {
      // Another worker started a job of the same type at the same instant: the partial unique index
      // "Job_one_running_per_type" rejected this claim. Leave the job queued for the next tick.
      if (/Job_one_running_per_type|23505|unique/i.test(String((e as Error).message))) break;
      throw e;
    }
    if (!claimed.length) break;
    await runJob(claimed[0].id);
    ran++;
  }
  return ran;
}
