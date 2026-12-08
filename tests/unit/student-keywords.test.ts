import { test } from "node:test";
import assert from "node:assert/strict";
import { KEYWORD_CATEGORIES, claimReason, keywordOverlaps, studentKeywords } from "../../src/lib/seo/student-keywords.ts";

const rows = studentKeywords();

test("every keyword is unique, categorised, classified and carries no metrics", () => {
  assert.equal(new Set(rows.map((r) => r.term)).size, rows.length);
  for (const c of KEYWORD_CATEGORIES) assert.ok(rows.some((r) => r.category === c), c);
  for (const r of rows) {
    assert.ok(r.intent && r.priority && r.role && r.location && r.source, r.term);
    for (const k of ["volume", "difficulty", "cpc", "competition"]) assert.ok(!(k in r), `${r.term} has ${k}`);
  }
});

test("claims that nobody has confirmed are always flagged", () => {
  for (const r of rows.filter((r) => /free|vtu|internship|certificat|placement/.test(r.term))) assert.ok(r.needsVerification, r.term);
  assert.match(claimReason("VTU approved internship")!, /VTU approval/);
  assert.equal(claimReason("ai training for students in bangalore"), null);
});

test("spelling variants are duplicates; different cities are not", () => {
  const o = keywordOverlaps(["ai internship in bangalore", "AI Internship in Bengaluru", "ai internship in mysore"]);
  assert.equal(o.length, 1);
  assert.equal(o[0].kind, "duplicate");
});
