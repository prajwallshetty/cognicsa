import "server-only";
import { db } from "@/lib/prisma";
import { enqueue, runJob } from "./queue";

/** Queues a job and runs it immediately so it appears in job history with logs and retry behaviour. */
export async function runNow(type: string, payload: object = {}): Promise<string> {
  const job = await enqueue(type, payload, { maxAttempts: 1 });
  await runJob(job.id);
  const done = await db().job.findUnique({ where: { id: job.id } });
  if (done?.status !== "SUCCEEDED") throw new Error(done?.lastError ?? "The job failed.");
  const lines = done.log.trim().split("\n").map((l) => l.replace(/^\[[^\]]+\]\s*/, ""));
  const detail = lines.filter((l) => !/^(Started|Finished)/.test(l)).at(-1);
  return detail ?? lines.at(-1) ?? "Done.";
}
