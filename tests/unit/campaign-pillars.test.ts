import { test } from "node:test";
import assert from "node:assert/strict";
import {
  allPillarSeedKeywords,
  CAMPAIGN_STAGES,
  classifyPillar,
  computePillarAllocation,
  detectCannibalisation,
  mapKeywordToTargetUrl,
  PILLARS,
  pillarForCourseSlug,
  pillarForPath,
} from "../../src/lib/seo/pillars.ts";

test("three business pillars are defined with Academy highest priority and 60/25/15 allocation", () => {
  assert.equal(PILLARS.length, 3);
  assert.equal(PILLARS[0].key, "academy");
  assert.equal(PILLARS[0].priorityRank, 1);
  assert.equal(PILLARS[0].targetAllocationPct, 60);
  assert.equal(PILLARS[1].key, "software_embedded");
  assert.equal(PILLARS[1].targetAllocationPct, 25);
  assert.equal(PILLARS[2].key, "industrial_ai");
  assert.equal(PILLARS[2].targetAllocationPct, 15);
  assert.equal(
    PILLARS.reduce((s, p) => s + p.targetAllocationPct, 0),
    100,
  );
});

test("campaign orchestrator defines all 12 stages in order", () => {
  assert.equal(CAMPAIGN_STAGES.length, 12);
  CAMPAIGN_STAGES.forEach((s, i) => {
    assert.equal(s.stepOrder, i + 1);
  });
});

test("classifyPillar separates Academy, Software & Embedded, and Industrial AI intent", () => {
  assert.equal(classifyPillar("best ai finishing school in bangalore"), "academy");
  assert.equal(classifyPillar("ai and ml with devops and cloud"), "academy");
  assert.equal(classifyPillar("generative ai training in bangalore"), "academy");
  assert.equal(classifyPillar("custom software development company in bangalore"), "software_embedded");
  assert.equal(classifyPillar("firmware development services"), "software_embedded");
  assert.equal(classifyPillar("iot product development"), "software_embedded");
  assert.equal(classifyPillar("predictive maintenance solutions"), "industrial_ai");
  assert.equal(classifyPillar("computer vision for manufacturing"), "industrial_ai");
  assert.equal(classifyPillar("industrial ai solutions india"), "industrial_ai");
});

test("Academy comprehensive programme keywords consolidate onto /academy/programmes/ai-finishing-school", () => {
  for (const kw of [
    "best ai finishing school in bangalore",
    "ai finishing school in bangalore",
    "ai training institute in bangalore",
    "ai and ml with devops and cloud",
    "generative ai training in bangalore",
    "software finishing school in bangalore",
  ]) {
    const m = mapKeywordToTargetUrl(kw, "academy");
    assert.equal(m.targetUrl, "/academy/programmes/ai-finishing-school", `Expected flagship URL for "${kw}"`);
  }

  assert.equal(
    mapKeywordToTargetUrl("firmware development services", "software_embedded").targetUrl,
    "/technologies/embedded-systems",
  );
  assert.equal(
    mapKeywordToTargetUrl("saas development company", "software_embedded").targetUrl,
    "/technologies/software-engineering",
  );
  assert.equal(
    mapKeywordToTargetUrl("smart factory solutions", "industrial_ai").targetUrl,
    "/technologies/industrial-automation",
  );
});

test("pillarForPath and pillarForCourseSlug map existing routes accurately", () => {
  assert.equal(pillarForPath("/academy/programmes/ai-finishing-school"), "academy");
  assert.equal(pillarForPath("/technologies/embedded-systems"), "software_embedded");
  assert.equal(pillarForPath("/technologies/industrial-automation"), "industrial_ai");
  assert.equal(pillarForCourseSlug("ai-finishing-school"), "academy");
  assert.equal(pillarForCourseSlug("software-engineering"), "software_embedded");
  assert.equal(pillarForCourseSlug("industrial-automation"), "industrial_ai");
});

test("detectCannibalisation identifies competing URLs and recommends consolidation", () => {
  const warnings = detectCannibalisation([
    { id: "1", term: "ai finishing school in bangalore", targetPath: "/academy/programmes/ai-finishing-school", intent: "commercial", cluster: "Academy" },
    { id: "2", term: "ai finishing school bengaluru", targetPath: "/academy/programmes/four-week-ai-training", intent: "commercial", cluster: "Academy" },
    { id: "3", term: "firmware development services", targetPath: "/technologies/embedded-systems", intent: "commercial", cluster: "Embedded" },
  ]);
  assert.equal(warnings.length, 1);
  assert.equal(warnings[0].recommendedUrl, "/academy/programmes/ai-finishing-school");
  assert.equal(warnings[0].urls.length, 2);
});

test("computePillarAllocation keeps 60/25/15 defaults and keeps Academy strictly highest with GSC data", () => {
  const def = computePillarAllocation();
  assert.deepEqual(def, { academy: 60, software_embedded: 25, industrial_ai: 15 });

  const adapted = computePillarAllocation({ academy: 100, software_embedded: 500, industrial_ai: 400 });
  assert.ok(adapted.academy >= 50);
  assert.equal(adapted.academy + adapted.software_embedded + adapted.industrial_ai, 100);
});

test("allPillarSeedKeywords produces unique terms across all three pillars", () => {
  const seeds = allPillarSeedKeywords();
  const terms = new Set(seeds.map((s) => s.term));
  assert.equal(terms.size, seeds.length);
  assert.ok(seeds.length >= 25);
});
