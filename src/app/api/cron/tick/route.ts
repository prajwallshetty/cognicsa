import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { hasDb } from "@/lib/prisma";
import { ensureAutomations, tickScheduler } from "@/lib/services/jobs/scheduler";
import { processDueJobs } from "@/lib/services/jobs/queue";

export const maxDuration = 300;

/** Call this every few minutes from any scheduler (system cron, Vercel Cron, GitHub Actions…) with `Authorization: Bearer $CRON_SECRET`. */
async function tick(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) return NextResponse.json({ error: "CRON_SECRET is not configured" }, { status: 503 });
  const given = Buffer.from(req.headers.get("authorization")?.replace(/^Bearer /, "") ?? ""), want = Buffer.from(secret);
  if (given.length !== want.length || !timingSafeEqual(given, want)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasDb) return NextResponse.json({ error: "DATABASE_URL is not configured" }, { status: 503 });
  await ensureAutomations();
  const queued = await tickScheduler();
  const ran = await processDueJobs(5);
  return NextResponse.json({ queued, ran });
}
export const GET = tick;
export const POST = tick;
