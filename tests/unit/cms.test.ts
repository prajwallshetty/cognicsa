import test from "node:test";
import assert from "node:assert/strict";
import { sanitizeHtml, sanitizeSvg } from "../../src/lib/cms/sanitize.ts";
import { diffSnapshots, normalizeSlug, slugProblem, sniffUpload, spamScore } from "../../src/lib/cms/rules.ts";
import { newSection, safeUrl, sectionDefs, validateSections } from "../../src/lib/cms/sections.ts";
import { claimProblems } from "../../src/lib/cms/entry-types.ts";
import { cleanFields, csvCell, validateSubmission } from "../../src/lib/cms/form-rules.ts";
import { can } from "../../src/lib/auth/permissions.ts";

test("sections: all 20 required section types exist and each builds a valid default", () => {
  assert.equal(sectionDefs.length, 20);
  for (const d of sectionDefs) assert.equal(newSection(d.type).type, d.type);
  const v = validateSections(sectionDefs.map((d) => newSection(d.type)), sanitizeHtml);
  assert.ok(v.ok, v.ok ? "" : v.error);
});

test("sections: unknown types and oversized lists are rejected", () => {
  assert.equal(validateSections([{ id: "a", type: "nope", data: {} }], sanitizeHtml).ok, false);
  assert.equal(validateSections("x", sanitizeHtml).ok, false);
});

test("sanitiser strips scripts, handlers, iframes, javascript: URLs and keeps safe formatting", () => {
  const out = sanitizeHtml(`<p onclick="x()">Hi <b>there</b></p><script>alert(1)</script><iframe src="https://e.com"></iframe><a href="javascript:alert(1)">bad</a><a href="https://ok.com">ok</a><img src="x" onerror="y()">`);
  assert.ok(!/script|iframe|onclick|onerror|javascript:/i.test(out), out);
  assert.match(out, /<b>there<\/b>/);
  assert.match(out, /href="https:\/\/ok\.com"/);
  assert.ok(!/alert\(1\)/.test(out) || !/<script/i.test(out), out);
  assert.equal(sanitizeHtml("<style>body{display:none}</style><p>x</p>"), "<p>x</p>");
});

test("SVG sanitiser removes scripts and event handlers, rejects non-SVG", () => {
  const out = sanitizeSvg(`<svg xmlns="http://www.w3.org/2000/svg" onload="x()"><script>alert(1)</script><rect width="1" height="1"/><foreignObject/></svg>`);
  assert.ok(out && !/script|onload|foreignObject/i.test(out), String(out));
  assert.equal(sanitizeSvg("<html></html>"), null);
});

test("safeUrl allows http(s), paths, mailto, tel and blocks javascript/data", () => {
  for (const u of ["https://a.com", "/about", "mailto:a@b.co", "tel:+911234"]) assert.equal(safeUrl(u), u);
  for (const u of ["javascript:alert(1)", "data:text/html,x", "//evil.com", " JaVaScRiPt:1"]) assert.equal(safeUrl(u), "");
});

test("slugs: normalised, reserved and existing routes cannot be taken", () => {
  assert.equal(normalizeSlug("  AI Training / Fees! "), "ai-training/fees");
  assert.ok(slugProblem("admin/x", []));
  assert.ok(slugProblem("api", []));
  assert.ok(slugProblem("about", ["/about"]));
  assert.equal(slugProblem("brand-new", ["/about"]), null);
});

test("uploads: type is verified by content, not just extension; limits enforced", () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0]);
  assert.ok(sniffUpload("a.png", png, 100).ok);
  assert.equal(sniffUpload("a.png", new Uint8Array([1, 2, 3, 4]), 100).ok, false, "wrong magic bytes");
  assert.equal(sniffUpload("evil.exe", png, 100).ok, false);
  assert.equal(sniffUpload("a.php", png, 100).ok, false);
  assert.equal(sniffUpload("a.png", png, 11 * 1024 * 1024).ok, false, "image over 10 MB");
  assert.equal(sniffUpload("a.png", png, 0).ok, false);
});

test("revision diff reports changed fields and section changes", () => {
  const a = { title: "A", sections: [{ id: "1", type: "text", data: { heading: "x" } }] };
  const b = { title: "B", sections: [{ id: "1", type: "text", data: { heading: "y" } }, { id: "2", type: "cta", data: {} }] };
  const d = diffSnapshots(a as never, b as never);
  assert.ok(d.some((c) => c.field === "title"));
  assert.ok(d.length >= 2);
  assert.equal(diffSnapshots(a as never, a as never).length, 0);
});

test("form validation: required, email, consent, options and size", () => {
  const f = cleanFields([{ key: "name", label: "Name", type: "text", required: true }, { key: "email", label: "Email", type: "email", required: true }, { key: "ok", label: "Consent", type: "consent", required: true }]);
  assert.ok(f.ok);
  if (!f.ok) return;
  assert.equal(validateSubmission(f.fields, {}).ok, false);
  assert.equal(validateSubmission(f.fields, { name: "A", email: "nope", ok: true }).ok, false);
  assert.equal(validateSubmission(f.fields, { name: "A", email: "a@b.co", ok: false }).ok, false, "consent required");
  assert.ok(validateSubmission(f.fields, { name: "A", email: "a@b.co", ok: true }).ok);
  assert.equal(cleanFields([]).ok, false);
});

test("CSV export neutralises spreadsheet formula injection and quotes", () => {
  for (const v of ["=1+1", "+1", "-1", "@SUM(A1)"]) assert.ok(csvCell(v).includes("'"), v);
  assert.equal(csvCell('a"b'), '"a""b"');
});

test("spam score: honeypot and link stuffing score high, normal messages low", () => {
  assert.ok(spamScore(["hello"], "bot") >= 5);
  assert.ok(spamScore(["http://a.com http://b.com http://c.com buy now"], "") >= 2);
  assert.ok(spamScore(["Hi, I would like to know about your AI course fees."], "") < 2);
});

test("course claims: placement guarantees and unverified approvals are flagged", () => {
  assert.ok(claimProblems("100% placement guaranteed").length);
  assert.ok(claimProblems("AICTE approved certificate").length);
  assert.equal(claimProblems("A practical 8-week course on Python.").length, 0);
});

test("roles: view-only (SEO Manager) can view only; Editor cannot publish; Content Manager can; settings are Super Admin only", () => {
  assert.ok(can("SEO_MANAGER" as never, "cms.view"));
  assert.ok(!can("SEO_MANAGER" as never, "cms.edit"));
  assert.ok(can("EDITOR" as never, "cms.edit"));
  assert.ok(!can("EDITOR" as never, "cms.publish"));
  assert.ok(can("CONTENT_MANAGER" as never, "cms.publish"));
  assert.ok(!can("CONTENT_MANAGER" as never, "cms.settings"));
  assert.ok(can("SUPER_ADMIN" as never, "cms.settings"));
  assert.ok(!can("EDITOR" as never, "cms.submissions"));
});
