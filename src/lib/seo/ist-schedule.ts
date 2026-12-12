/**
 * Explicit Asia/Kolkata (IST, UTC+05:30) twice-daily scheduling helpers.
 * Never relies on the server's local timezone.
 *
 * Morning run: 09:00 AM IST  (03:30 UTC)
 * Night run:   09:00 PM IST  (15:30 UTC)
 */

export const IST_TIMEZONE = "Asia/Kolkata";
export const IST_OFFSET_MS = 5.5 * 3_600_000; // India has no DST
export const MORNING_HOUR_IST = 9;
export const NIGHT_HOUR_IST = 21;

export type IstSlot = "morning" | "night";

export interface ScheduledSlot {
  slot: IstSlot;
  /** Exact UTC Date corresponding to the IST scheduled time */
  runAt: Date;
  /** Human-readable IST label, e.g. "12 Dec 2026, 09:00 PM IST" */
  labelIst: string;
  /** Idempotent key unique to this date + slot, e.g. "2026-12-12:morning" */
  slotKey: string;
}

/** Converts a UTC Date into shifted IST calendar components. */
export function toIstParts(date: Date): {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  hour: number; // 0-23
  minute: number; // 0-59
  dateKey: string; // YYYY-MM-DD in IST
} {
  const shifted = new Date(date.getTime() + IST_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth() + 1;
  const day = shifted.getUTCDate();
  const hour = shifted.getUTCHours();
  const minute = shifted.getUTCMinutes();
  const dateKey = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return { year, month, day, hour, minute, dateKey };
}

/** Builds a UTC Date from an IST wall-clock date/time. */
export function fromIst(year: number, month: number, day: number, hour: number, minute = 0): Date {
  const utcMs = Date.UTC(year, month - 1, day, hour, minute, 0, 0) - IST_OFFSET_MS;
  return new Date(utcMs);
}

/** Formats any Date in explicit Asia/Kolkata timezone. */
export function formatIst(date: Date | string | null | undefined): string {
  if (!date) return "Not scheduled";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "Invalid date";
  const formatted = new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIMEZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(d);
  return `${formatted.toUpperCase()} IST`;
}

/**
 * Returns the next scheduled IST execution slot (09:00 AM IST or 09:00 PM IST)
 * strictly after `now`.
 */
export function nextIstSlot(
  now = new Date(),
  morningHour = MORNING_HOUR_IST,
  nightHour = NIGHT_HOUR_IST,
): ScheduledSlot {
  const p = toIstParts(now);
  const morningToday = fromIst(p.year, p.month, p.day, morningHour, 0);
  const nightToday = fromIst(p.year, p.month, p.day, nightHour, 0);

  if (morningToday.getTime() > now.getTime()) {
    return {
      slot: "morning",
      runAt: morningToday,
      labelIst: formatIst(morningToday),
      slotKey: `${p.dateKey}:morning`,
    };
  }
  if (nightToday.getTime() > now.getTime()) {
    return {
      slot: "night",
      runAt: nightToday,
      labelIst: formatIst(nightToday),
      slotKey: `${p.dateKey}:night`,
    };
  }

  // Next day morning in IST
  const tomorrowShifted = new Date(now.getTime() + IST_OFFSET_MS + 86_400_000);
  const ty = tomorrowShifted.getUTCFullYear();
  const tm = tomorrowShifted.getUTCMonth() + 1;
  const td = tomorrowShifted.getUTCDate();
  const tomorrowKey = `${ty}-${String(tm).padStart(2, "0")}-${String(td).padStart(2, "0")}`;
  const morningTomorrow = fromIst(ty, tm, td, morningHour, 0);
  return {
    slot: "morning",
    runAt: morningTomorrow,
    labelIst: formatIst(morningTomorrow),
    slotKey: `${tomorrowKey}:morning`,
  };
}

/**
 * Returns the slot key for a due execution if `now` is within the execution window
 * for either 09:00 AM IST or 09:00 PM IST (default 45-minute catch-up window).
 */
export function dueIstSlot(
  now = new Date(),
  windowMinutes = 45,
  morningHour = MORNING_HOUR_IST,
  nightHour = NIGHT_HOUR_IST,
): ScheduledSlot | null {
  const p = toIstParts(now);
  const candidates: { slot: IstSlot; runAt: Date }[] = [
    { slot: "morning", runAt: fromIst(p.year, p.month, p.day, morningHour, 0) },
    { slot: "night", runAt: fromIst(p.year, p.month, p.day, nightHour, 0) },
  ];
  const windowMs = windowMinutes * 60_000;
  for (const c of candidates) {
    const diff = now.getTime() - c.runAt.getTime();
    if (diff >= 0 && diff <= windowMs) {
      return {
        slot: c.slot,
        runAt: c.runAt,
        labelIst: formatIst(c.runAt),
        slotKey: `${p.dateKey}:${c.slot}`,
      };
    }
  }
  return null;
}

/**
 * Validates generated content against mandatory autonomous publishing safety rules.
 * Blocks fabricated guarantees, malicious HTML/scripts, empty metadata, and keyword stuffing.
 */
export function validateAutoPublishSafety(input: {
  title: string;
  description: string;
  bodyText: string;
  targetKeyword?: string | null;
  qualityScore: number;
  qualityThreshold: number;
  hasDuplicateTitle: boolean;
  hasUnverifiedClaims: boolean;
}): { ok: boolean; reasons: string[] } {
  const reasons: string[] = [];
  if (!input.title || input.title.trim().length < 10) reasons.push("Title is too short or missing.");
  if (!input.description || input.description.trim().length < 70 || input.description.trim().length > 180) {
    reasons.push(`Meta description length (${input.description?.trim().length ?? 0}) must be 70–180 characters.`);
  }
  if (input.hasDuplicateTitle) reasons.push("Duplicate title already exists on the site.");
  if (input.hasUnverifiedClaims) reasons.push("Contains unverified business claims, placement guarantees, or fabricated metrics.");
  if (/<script\b|javascript:|onerror\s*=|onload\s*=/i.test(`${input.title} ${input.description} ${input.bodyText}`)) {
    reasons.push("Rejected due to unsafe HTML/script injection pattern.");
  }
  if (input.qualityScore < input.qualityThreshold) {
    reasons.push(`Quality score ${input.qualityScore}/100 is below the autonomous publishing threshold (${input.qualityThreshold}).`);
  }
  if (input.targetKeyword) {
    const words = input.bodyText.split(/\s+/).filter(Boolean).length;
    const kw = input.targetKeyword.toLowerCase();
    const hits = input.bodyText.toLowerCase().split(kw).length - 1;
    if (words > 100 && hits / words > 0.025) {
      reasons.push("Keyword density exceeds safe threshold (possible keyword stuffing).");
    }
  }
  return { ok: reasons.length === 0, reasons };
}
