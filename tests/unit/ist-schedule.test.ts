import { test } from "node:test";
import assert from "node:assert/strict";
import {
  dueIstSlot,
  formatIst,
  fromIst,
  nextIstSlot,
  toIstParts,
  validateAutoPublishSafety,
} from "../../src/lib/seo/ist-schedule.ts";

test("IST conversions match exact Asia/Kolkata UTC+05:30 offsets", () => {
  // 09:00 AM IST === 03:30 UTC
  const morningUtc = fromIst(2026, 12, 12, 9, 0);
  assert.equal(morningUtc.toISOString(), "2026-12-12T03:30:00.000Z");
  const parts = toIstParts(morningUtc);
  assert.equal(parts.hour, 9);
  assert.equal(parts.minute, 0);
  assert.equal(parts.dateKey, "2026-12-12");

  // 09:00 PM IST === 15:30 UTC
  const nightUtc = fromIst(2026, 12, 12, 21, 0);
  assert.equal(nightUtc.toISOString(), "2026-12-12T15:30:00.000Z");
  assert.ok(formatIst(nightUtc).includes("IST"));
});

test("nextIstSlot returns 09:00 AM IST, 09:00 PM IST, and wraps cleanly to next morning", () => {
  // At 08:00 AM IST -> 09:00 AM IST same day
  const beforeMorning = fromIst(2026, 12, 12, 8, 0);
  const s1 = nextIstSlot(beforeMorning);
  assert.equal(s1.slot, "morning");
  assert.equal(s1.slotKey, "2026-12-12:morning");

  // At 10:00 AM IST -> 09:00 PM IST same day
  const afterMorning = fromIst(2026, 12, 12, 10, 0);
  const s2 = nextIstSlot(afterMorning);
  assert.equal(s2.slot, "night");
  assert.equal(s2.slotKey, "2026-12-12:night");

  // At 22:00 IST -> 09:00 AM IST next day
  const afterNight = fromIst(2026, 12, 12, 22, 0);
  const s3 = nextIstSlot(afterNight);
  assert.equal(s3.slot, "morning");
  assert.equal(s3.slotKey, "2026-12-13:morning");
});

test("dueIstSlot matches morning and night windows and rejects outside times", () => {
  assert.equal(dueIstSlot(fromIst(2026, 12, 12, 9, 10))?.slotKey, "2026-12-12:morning");
  assert.equal(dueIstSlot(fromIst(2026, 12, 12, 21, 5))?.slotKey, "2026-12-12:night");
  assert.equal(dueIstSlot(fromIst(2026, 12, 12, 14, 0)), null);
  assert.equal(dueIstSlot(fromIst(2026, 12, 12, 8, 59)), null);
});

test("validateAutoPublishSafety approves clean content and blocks unsafe/low-quality content", () => {
  const ok = validateAutoPublishSafety({
    title: "AI Finishing School in Bangalore: Complete Practical Guide",
    description: "Learn Python, AI, ML, Generative AI, DevOps, and Cloud through structured hands-on engineering projects at Cognicsa Academy in Bangalore.",
    bodyText: "Practical engineering education combines Python programming, machine learning, deep learning, DevOps, and cloud deployment across real projects. ".repeat(20),
    targetKeyword: "ai finishing school",
    qualityScore: 82,
    qualityThreshold: 70,
    hasDuplicateTitle: false,
    hasUnverifiedClaims: false,
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.reasons.length, 0);

  const blocked = validateAutoPublishSafety({
    title: "AI Course",
    description: "Short",
    bodyText: "Guaranteed job <script>alert(1)</script>",
    qualityScore: 55,
    qualityThreshold: 70,
    hasDuplicateTitle: true,
    hasUnverifiedClaims: true,
  });
  assert.equal(blocked.ok, false);
  assert.ok(blocked.reasons.length >= 4);
});
