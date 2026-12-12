import test from "node:test";
import assert from "node:assert/strict";
import { capabilities } from "../../src/lib/content/technologies.ts";
import { capabilityToEntry, coursePath, liveCapability, liveProgramme, programmeToEntry, servicePath } from "../../src/lib/cms/live-content.ts";
import { entryDef } from "../../src/lib/cms/entry-types.ts";
import { resolveTracking, tagStatus, containerDestinations } from "../../src/lib/seo/tracking.ts";
import type { Field } from "../../src/lib/cms/sections.ts";
import type { Programme } from "../../src/lib/content/programmes.ts";

const svc = capabilities[0];

test("no CMS entry leaves the built-in service page unchanged", () => {
  assert.equal(liveCapability(svc, null), svc);
  assert.equal(liveCapability(undefined, null), null);
});

test("an imported service renders exactly like the built-in page", () => {
  for (const c of capabilities) {
    const e = capabilityToEntry(c);
    assert.deepEqual(liveCapability(c, { slug: e.slug, title: e.title, data: JSON.parse(JSON.stringify(e.data)) }), c, c.slug);
  }
});

test("a CMS field replaces only that field; empty fields and incomplete list items keep the built-in text", () => {
  const out = liveCapability(svc, { slug: svc.slug, title: svc.title, data: { heroTitle: "New headline", heroIntro: "  ", offerings: [{ title: "Only a title" }], deliverables: [{ text: "One" }] } })!;
  assert.equal(out.heroTitle, "New headline");
  assert.equal(out.heroIntro, svc.heroIntro);
  assert.deepEqual(out.offerings, svc.offerings);
  assert.deepEqual(out.deliverables, ["One"]);
  assert.equal(out.href, svc.href);
  assert.equal(out.icon, svc.icon);
});

test("stack and module items are entered one per line", () => {
  const out = liveCapability(svc, { slug: svc.slug, title: "", data: { stack: [{ group: "Cloud", items: " AWS \n\nAzure\n" }] } })!;
  assert.deepEqual(out.stack, [{ group: "Cloud", items: ["AWS", "Azure"] }]);
  assert.equal(out.title, svc.title);
});

test("a CMS-only service gets a page under /technologies with safe defaults", () => {
  const out = liveCapability(undefined, { slug: "data-engineering", title: "Data Engineering", data: { summary: "Pipelines." } })!;
  assert.equal(out.href, servicePath("data-engineering"));
  assert.equal(out.metaTitle, "Data Engineering");
  assert.equal(out.heroIntro, "Pipelines.");
  assert.deepEqual(out.stack, []);
  assert.ok(out.icon);
});

const prog: Programme = {
  slug: "two-day-ai-workshop", path: "/academy/workshops/two-day-ai-workshop", parent: { name: "Workshops", path: "/academy/workshops" },
  metaTitle: "Two-Day AI Workshop in Bengaluru | Cognicsa Academy", metaDescription: "Desc", eyebrow: "Eyebrow", title: "Title", highlight: ["AI"], intro: "Intro",
  facts: [{ label: "Duration", value: "Two days" }], overview: { heading: "H", text: "T" }, audience: "A", curriculumHeading: "C",
  modules: [{ title: "Day 1", when: "Morning", items: ["x", "y"] }, { title: "Day 2", items: ["z"] }], outcomes: ["o"], faqs: [{ q: "q", a: "a" }],
  enquiry: { kind: "general", enquiryType: "Academy & training" }, enquiryCta: "Enquire", whatsapp: { context: "academy", label: "WA" }, courseMode: ["Onsite", "Online"],
};

test("an imported course renders exactly like the built-in page and keeps its URL", () => {
  const e = programmeToEntry(prog);
  assert.equal(e.title, "Two-Day AI Workshop");
  assert.equal(e.data.category, "Technical workshop");
  assert.equal(e.data.mode, "Hybrid");
  assert.deepEqual(liveProgramme(prog, { slug: e.slug, title: e.title, data: JSON.parse(JSON.stringify(e.data)) }), prog);
  assert.equal(coursePath(prog.slug, prog), prog.path);
});

test("a CMS-only course lives under /academy/programmes and uses the general enquiry form", () => {
  const out = liveProgramme(undefined, { slug: "data-science", title: "Data Science", data: { summary: "S", duration: "8 weeks", mode: "Online" } })!;
  assert.equal(out.path, "/academy/programmes/data-science");
  assert.deepEqual(out.courseMode, ["Online"]);
  assert.deepEqual(out.facts, [{ label: "Duration", value: "8 weeks" }, { label: "Format", value: "Online" }]);
  assert.equal(out.enquiry.kind, "general");
});

test("imported text fits the CMS field limits, so saving it cannot clip anything", () => {
  const check = (fields: Field[], data: Record<string, unknown>, where: string) => {
    for (const f of fields) {
      const v = data[f.key];
      if (f.type === "list") { assert.ok((v as unknown[]).length <= (f.max ?? 30), `${where}.${f.key} count`); for (const it of v as Record<string, unknown>[]) check(f.fields ?? [], it, `${where}.${f.key}`); }
      else if (typeof v === "string" && (f.type === "text" || f.type === "textarea")) assert.ok(v.length <= (f.max ?? 2000), `${where}.${f.key} is ${v.length} > ${f.max}`);
      else if (f.type === "select") assert.ok(f.options!.includes(String(v)), `${where}.${f.key}=${String(v)}`);
    }
  };
  for (const c of capabilities) check(entryDef("service")!.fields, capabilityToEntry(c).data, c.slug);
  check(entryDef("course")!.fields, programmeToEntry(prog).data, prog.slug);
});

test("tracking: the admin setting wins over the environment; invalid IDs are never loaded", () => {
  const r = resolveTracking({ gtmId: "gtm-abc123" }, { gtm: "GTM-ENV1", ga4: "GTM-WZMK333G" });
  assert.equal(r.ids.gtm, "GTM-ABC123");
  assert.equal(r.source.gtm, "admin");
  assert.equal(r.ids.ga4, null);
  assert.deepEqual(r.invalid, ["ga4"]);
  const off = resolveTracking({ enabled: false, gtmId: "GTM-ABC123" }, {});
  assert.deepEqual(off.ids, { gtm: null, ga4: null, metaPixel: null });
  assert.equal(resolveTracking(null, {}).ids.gtm, null);
});

test("tracking status is never 'verified' just because an ID is saved", () => {
  const now = new Date("2026-12-10T12:00:00Z");
  const base = { enabled: true, value: "GTM-ABC123", valid: true, now };
  assert.equal(tagStatus({ ...base, value: "" }), "CONFIGURATION REQUIRED");
  assert.equal(tagStatus({ ...base, valid: false }), "INVALID ID");
  assert.equal(tagStatus({ ...base, enabled: false }), "DISABLED");
  assert.equal(tagStatus(base), "CONFIGURED");
  assert.equal(tagStatus({ ...base, check: { ok: true, at: now.toISOString() } }), "INSTALLED — NOT VERIFIED");
  assert.equal(tagStatus({ ...base, check: { ok: false, at: now.toISOString() } }), "FAILED");
  assert.equal(tagStatus({ ...base, seenAt: "2026-12-09T12:00:00Z" }), "VERIFIED WORKING");
  assert.equal(tagStatus({ ...base, seenAt: "2026-11-01T12:00:00Z" }), "CONFIGURED");
  assert.deepEqual(containerDestinations('x "G-G2H9S95X1J" y G-G2H9S95X1J'), ["G-G2H9S95X1J"]);
});
