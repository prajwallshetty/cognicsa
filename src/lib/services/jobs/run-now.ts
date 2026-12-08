import "server-only";
import { after } from "next/server";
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

/**
 * Starts a job without making the request wait for it (use for anything that calls an AI provider or the network).
 * The job is queued (one active job per type; a second click reports the one already running), then executed right after the
 * response is sent; if the process restarts first, the scheduler tick picks it up. The page shows progress under Agents/Activity.
 */
export async function queueNow(type: string, payload: object = {}): Promise<string> {
  const active = await db().job.findFirst({ where: { type, status: { in: ["QUEUED", "RUNNING"] } }, select: { id: true, status: true } });
  if (active) return `Already ${active.status === "RUNNING" ? "running" : "queued"} — results appear on the Agents page when it finishes.`;
  const job = await enqueue(type, payload, { maxAttempts: 1, priority: 3 });
  after(() => runJob(job.id).catch(() => undefined));
  return "Started in the background — you can keep working; results appear on the Agents page when it finishes.";
}
