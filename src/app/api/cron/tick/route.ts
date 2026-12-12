import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { db, hasDb } from "@/lib/prisma";
import { automationConfig } from "@/lib/services/system/automation-config";
import { ensureAutomations, tickScheduler } from "@/lib/services/jobs/scheduler";
import { processDueJobs, enqueue } from "@/lib/services/jobs/queue";
import { getAutopilotConfig, saveAutopilotConfig } from "@/lib/seo/autopilot-config";
import { dueIstSlot } from "@/lib/seo/ist-schedule";
import { startOrResumeCampaign } from "@/lib/seo/campaign-orchestrator";

export const maxDuration = 300;

/** Call this every few minutes from any scheduler (system cron, Vercel Cron, GitHub Actions…) with `Authorization: Bearer $CRON_SECRET`. */
async function tick(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) return NextResponse.json({ error: "CRON_SECRET is not configured" }, { status: 503 });
  const given = Buffer.from(req.headers.get("authorization")?.replace(/^Bearer /, "") ?? ""), want = Buffer.from(secret);
  if (given.length !== want.length || !timingSafeEqual(given, want)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasDb) return NextResponse.json({ error: "DATABASE_URL is not configured" }, { status: 503 });
  const cfg = automationConfig();
  // Kill switch: nothing scheduled is queued or run. Jobs started with "Run now" in the admin panel are unaffected.
  if (!cfg.enabled) return NextResponse.json({ paused: true, reason: "SEO_AUTOMATION_ENABLED=false" });
  // Minimum interval between ticks that do work, however often the external cron calls (atomic across workers).
  if (cfg.intervalMinutes && !(await claimTick(cfg.intervalMinutes))) return NextResponse.json({ skipped: true, reason: `SEO_AUTOMATION_INTERVAL_MINUTES=${cfg.intervalMinutes}` });
  await ensureAutomations();
  const queued = await tickScheduler();

  // Twice-daily autonomous SEO campaign (09:00 AM IST & 09:00 PM IST, Asia/Kolkata)
  let istSlotTriggered: string | null = null;
  const autopilot = await getAutopilotConfig();
  if (autopilot.enabled && !autopilot.paused && !autopilot.emergencyStopped) {
    const slot = dueIstSlot(new Date(), 45, autopilot.morningHourIst, autopilot.nightHourIst);
    if (slot && autopilot.lastScheduledSlotKey !== slot.slotKey) {
      // Idempotently claim this IST slot before creating/enqueueing the campaign
      const started = await startOrResumeCampaign({ userEmail: `scheduler:${slot.slotKey}`, forceNew: false });
      await enqueue(
        "seo_campaign",
        { campaignId: started.campaignId, slot: slot.slot, slotKey: slot.slotKey },
        { maxAttempts: 2, priority: 2, dedupeKey: `seo_campaign_slot:${slot.slotKey}` },
      );
      await saveAutopilotConfig({ lastScheduledSlotKey: slot.slotKey }, "scheduler");
      istSlotTriggered = slot.slotKey;
    }
  }

  const ran = await processDueJobs(Math.max(5, cfg.maxConcurrentJobs));
  return NextResponse.json({ queued, ran, istSlotTriggered });
}
/** True for exactly one caller per interval: the row is only written when the previous tick is old enough. */
async function claimTick(minutes: number) {
  const rows = await db().$queryRaw<{ key: string }[]>`
    INSERT INTO "Setting"(key, value, "updatedAt") VALUES ('scheduler_tick', jsonb_build_object('at', now()), now())
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, "updatedAt" = now()
      WHERE ("Setting".value->>'at')::timestamptz <= now() - make_interval(mins => ${minutes}::int) + interval '5 seconds'
    RETURNING key`;
  return rows.length === 1;
}

export const GET = tick;
export const POST = tick;
