import assert from "node:assert/strict";
import test from "node:test";
import { confirmedLab, mergeXrContent, xrDefaults, xrDefaultsAsEntryData } from "../../src/lib/content/xr-programme.ts";
import { PROGRAMME_PRIORITY, XR_ARTICLE_TOPICS, XR_KEYWORDS, isXrTerm, programmeRank } from "../../src/lib/seo/programme-priority.ts";
import { claimProblems, entryDef } from "../../src/lib/cms/entry-types.ts";
import { similarTopic } from "../../src/lib/seo/keyword-rules.ts";
import { suggestedPath } from "../../src/lib/seo/student-keywords.ts";

test("xr defaults: 12 modules with practicals, 3 audiences, 3 pathways, 10 projects, no faculty", () => {
  assert.equal(xrDefaults.modules.length, 12);
  assert.ok(xrDefaults.modules.every((m) => m.practical && m.topics.length >= 3));
  assert.equal(xrDefaults.audiences.length, 3);
  assert.equal(xrDefaults.pathways.length, 3);
  assert.equal(xrDefaults.projects.length, 10);
  assert.equal(xrDefaults.faculty.length, 0);
  assert.equal(xrDefaults.h1, "AR VR XR & Spatial Computing Course in Bangalore");
});

test("xr defaults make no claims the CMS would refuse, and no hardware is marked available", () => {
  assert.deepEqual(claimProblems(JSON.stringify(xrDefaults)), []);
  assert.ok(confirmedLab(xrDefaults).every((x) => x.group === "Software"));
  assert.ok(!/technologics/i.test(JSON.stringify(xrDefaults)));
});

test("mergeXrContent: empty CMS data keeps defaults; edited fields replace them", () => {
  assert.deepEqual(mergeXrContent(null), xrDefaults);
  assert.deepEqual(mergeXrContent(xrDefaultsAsEntryData()), xrDefaults, "round-trips through the CMS shape");
  const m = mergeXrContent({ heroHeadline: "  New headline ", modules: [{ title: "Only module", stage: "Capstone", topics: "- a\n- b\n\n", practical: "p" }], deepDives: [{ key: "vr", heading: "VR edited", intro: "" }] });
  assert.equal(m.heroHeadline, "New headline");
  assert.deepEqual(m.modules, [{ title: "Only module", stage: "Capstone", summary: "", topics: ["a", "b"], practical: "p" }]);
  assert.equal(m.deepDives.find((d) => d.key === "vr")!.heading, "VR edited");
  assert.equal(m.deepDives.find((d) => d.key === "vr")!.intro, xrDefaults.deepDives[1].intro, "blank deep-dive fields keep the default");
  assert.equal(m.deepDives.length, 8);
  assert.equal(m.title, xrDefaults.title);
});

test("mergeXrContent: unapproved faculty never shown; external or invalid links dropped; bad enums fall back", () => {
  const m = mergeXrContent({ faculty: [{ name: "A", approved: "no" }, { name: "B", approved: "yes", role: "Mentor" }], links: [{ label: "x", href: "https://evil.example" }, { label: "y", href: "//evil" }, { label: "ok", href: "/academy" }], lab: [{ name: "Printer", status: "Definitely", group: "Nope" }] });
  assert.deepEqual(m.faculty.map((f) => f.name), ["B"]);
  assert.deepEqual(m.links.map((l) => l.href), ["/academy"]);
  assert.equal(m.lab[0].status, "To be confirmed");
  assert.equal(m.lab[0].group, "XR hardware");
});

test("programme entry type exists in the CMS and its fields cover every section", () => {
  const d = entryDef("programme")!;
  const keys = d.fields.map((f) => f.key);
  for (const k of ["metaTitle", "metaDescription", "h1", "heroHeadline", "overview", "audiences", "modules", "deepDives", "projects", "lab", "faqs", "faculty", "links", "duration", "format", "pathways"]) assert.ok(keys.includes(k), k);
});

test("SEO priority: AI Finishing School first, AR/VR second; XR keywords map to the programme page", () => {
  assert.equal(programmeRank("ai-finishing-school"), 1);
  assert.equal(programmeRank("ar-vr-xr-spatial-computing"), 2);
  assert.ok(programmeRank("four-week-ai-training") > 2);
  assert.equal(PROGRAMME_PRIORITY[0].slug, "ai-finishing-school");
  assert.equal(XR_KEYWORDS.length, 15);
  assert.ok(XR_KEYWORDS.every(isXrTerm), XR_KEYWORDS.filter((k) => !isXrTerm(k)).join(", "));
  assert.ok(!isXrTerm("ai training course bengaluru") && !isXrTerm("vtu internship"));
  assert.equal(suggestedPath("ar vr course in bangalore"), "/academy/programmes/ar-vr-xr-spatial-computing");
  assert.equal(suggestedPath("it finishing school in bangalore"), "/academy/programmes/ai-finishing-school");
});

test("supporting article topics are distinct (no near-identical articles)", () => {
  for (let i = 0; i < XR_ARTICLE_TOPICS.length; i++) for (let j = i + 1; j < XR_ARTICLE_TOPICS.length; j++) assert.ok(!similarTopic(XR_ARTICLE_TOPICS[i].topic, XR_ARTICLE_TOPICS[j].topic), `${XR_ARTICLE_TOPICS[i].topic} ~ ${XR_ARTICLE_TOPICS[j].topic}`);
});

test("pillars: AR/VR keywords join the Academy pillar, map to the programme page and rank after AI Finishing School", async () => {
  const { allPillarSeedKeywords, classifyPillar, mapKeywordToTargetUrl, pillarForCourseSlug, PILLARS } = await import("../../src/lib/seo/pillars.ts");
  assert.equal(PILLARS[0].primaryUrl, "/academy/programmes/ai-finishing-school", "AI Finishing School stays the Academy's primary target");
  assert.equal(pillarForCourseSlug("ar-vr-xr-spatial-computing"), "academy");
  for (const k of XR_KEYWORDS) {
    const p = classifyPillar(k);
    assert.equal(p, "academy", k);
    assert.equal(mapKeywordToTargetUrl(k, p).targetUrl, "/academy/programmes/ar-vr-xr-spatial-computing", k);
  }
  assert.equal(mapKeywordToTargetUrl("ai finishing school in bangalore", "academy").targetUrl, "/academy/programmes/ai-finishing-school");
  const seeds = allPillarSeedKeywords();
  const xr = seeds.filter((s) => s.courseSlug === "ar-vr-xr-spatial-computing");
  assert.ok(xr.length >= 4 && xr.every((s) => s.priority === 2));
  assert.ok(seeds.filter((s) => s.courseSlug === "ai-finishing-school").every((s) => s.priority === 1));
});
