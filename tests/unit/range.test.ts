import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveRange, dateList, change } from "../../src/lib/analytics/range.ts";
import { bucketOf } from "../../src/lib/analytics/channels.ts";
import { can, capabilities } from "../../src/lib/auth/permissions.ts";

const NOW = Date.parse("2026-12-06T10:00:00Z");

test("presets resolve to inclusive UTC days with an equal-length previous period", () => {
  const r = resolveRange({ range: "7d" }, NOW);
  assert.deepEqual([r.from, r.to, r.days], ["2026-11-30", "2026-12-06", 7]);
  assert.deepEqual([r.prevFrom, r.prevTo], ["2026-11-23", "2026-11-29"]);
  const y = resolveRange({ range: "yesterday" }, NOW);
  assert.deepEqual([y.from, y.to, y.days], ["2026-12-05", "2026-12-05", 1]);
  const lm = resolveRange({ range: "last-month" }, NOW);
  assert.deepEqual([lm.from, lm.to], ["2026-11-01", "2026-11-30"]);
});

test("custom ranges are validated, ordered and clamped", () => {
  assert.equal(resolveRange({ range: "custom", from: "garbage", to: "x" }, NOW).preset, "30d");
  const swapped = resolveRange({ range: "custom", from: "2026-12-03", to: "2026-12-01" }, NOW);
  assert.deepEqual([swapped.from, swapped.to], ["2026-12-01", "2026-12-03"]);
  assert.equal(resolveRange({ range: "custom", from: "2026-12-01", to: "2030-01-01" }, NOW).to, "2026-12-06");
  assert.ok(resolveRange({ range: "custom", from: "2000-01-01", to: "2026-12-01" }, NOW).days <= 550);
});

test("dateList and change", () => {
  assert.deepEqual(dateList("2026-12-01", "2026-12-03"), ["2026-12-01", "2026-12-02", "2026-12-03"]);
  assert.equal(change(150, 100), 0.5);
  assert.equal(change(5, 0), null);
});

test("GA4 channel groups map to reporting buckets", () => {
  assert.equal(bucketOf("Organic Search"), "organic");
  assert.equal(bucketOf("Paid Search"), "paid");
  assert.equal(bucketOf("Organic Social"), "social");
  assert.equal(bucketOf("Direct"), "direct");
  assert.equal(bucketOf("Referral"), "referral");
});

test("capability matrix: editors never reach analytics or credentials; only super admin manages users", () => {
  assert.equal(can("EDITOR", "analytics.view"), false);
  assert.equal(can("CONTENT_MANAGER", "analytics.view"), true);
  assert.equal(can("CONTENT_MANAGER", "analytics.manage"), false);
  assert.equal(can("SEO_MANAGER", "analytics.manage"), true);
  for (const c of ["settings.credentials", "settings.users", "settings.automation"] as const) assert.deepEqual([...capabilities[c]], ["SUPER_ADMIN"]);
});
