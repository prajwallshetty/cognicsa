import "server-only";
import { db } from "@/lib/prisma";
import { MORNING_HOUR_IST, NIGHT_HOUR_IST, IST_TIMEZONE } from "./ist-schedule";

export interface AutopilotConfig {
  enabled: boolean;
  autoPublish: boolean;
  paused: boolean;
  emergencyStopped: boolean;
  qualityThreshold: number;
  morningHourIst: number;
  nightHourIst: number;
  timezone: string;
  maxBlogsPerRun: number;
  maxPagesPerRun: number;
  lastScheduledSlotKey: string | null;
  updatedBy: string | null;
  updatedAt: string | null;
}

export const DEFAULT_AUTOPILOT_CONFIG: AutopilotConfig = {
  enabled: false,
  autoPublish: true,
  paused: false,
  emergencyStopped: false,
  qualityThreshold: 70,
  morningHourIst: MORNING_HOUR_IST,
  nightHourIst: NIGHT_HOUR_IST,
  timezone: IST_TIMEZONE,
  maxBlogsPerRun: 1,
  maxPagesPerRun: 1,
  lastScheduledSlotKey: null,
  updatedBy: null,
  updatedAt: null,
};

const SETTING_KEY = "seo_autopilot";

export async function getAutopilotConfig(): Promise<AutopilotConfig> {
  const row = await db().setting.findUnique({ where: { key: SETTING_KEY } }).catch(() => null);
  const raw = (row?.value as Partial<AutopilotConfig> | undefined) ?? {};
  return {
    ...DEFAULT_AUTOPILOT_CONFIG,
    ...raw,
    qualityThreshold: Math.max(50, Math.min(95, Number(raw.qualityThreshold ?? DEFAULT_AUTOPILOT_CONFIG.qualityThreshold))),
    maxBlogsPerRun: Math.max(0, Math.min(3, Number(raw.maxBlogsPerRun ?? DEFAULT_AUTOPILOT_CONFIG.maxBlogsPerRun))),
    maxPagesPerRun: Math.max(0, Math.min(2, Number(raw.maxPagesPerRun ?? DEFAULT_AUTOPILOT_CONFIG.maxPagesPerRun))),
    timezone: IST_TIMEZONE,
  };
}

export async function saveAutopilotConfig(
  patch: Partial<AutopilotConfig>,
  userEmail: string,
): Promise<AutopilotConfig> {
  const current = await getAutopilotConfig();
  const next: AutopilotConfig = {
    ...current,
    ...patch,
    qualityThreshold: Math.max(50, Math.min(95, Number(patch.qualityThreshold ?? current.qualityThreshold))),
    maxBlogsPerRun: Math.max(0, Math.min(3, Number(patch.maxBlogsPerRun ?? current.maxBlogsPerRun))),
    maxPagesPerRun: Math.max(0, Math.min(2, Number(patch.maxPagesPerRun ?? current.maxPagesPerRun))),
    timezone: IST_TIMEZONE,
    updatedBy: userEmail,
    updatedAt: new Date().toISOString(),
  };

  await db().setting.upsert({
    where: { key: SETTING_KEY },
    create: { key: SETTING_KEY, value: next as never },
    update: { value: next as never },
  });

  // Also keep the existing Automation row for "seo_campaign" in sync when enabled/disabled
  await db().automation.upsert({
    where: { key: "seo_campaign" },
    create: {
      key: "seo_campaign",
      enabled: next.enabled && !next.paused && !next.emergencyStopped,
      cadence: "INTERVAL",
      everyMinutes: 720, // 12h fallback; actual slot gating uses Asia/Kolkata 09:00 & 21:00
      config: { timezone: IST_TIMEZONE, morningHourIst: next.morningHourIst, nightHourIst: next.nightHourIst } as never,
    },
    update: {
      enabled: next.enabled && !next.paused && !next.emergencyStopped,
    },
  }).catch(() => {});

  return next;
}
