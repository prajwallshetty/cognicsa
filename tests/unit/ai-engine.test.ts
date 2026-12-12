import test from "node:test";
import assert from "node:assert/strict";
import { backoffMs, cacheKey, classifyError, defaultBudgets, estimateTokens, isTask, parseDuration, parseJson, pickModel, quotaDecision, retryable, taskFor, tasks, type Usage } from "../../src/lib/integrations/ai/tasks.ts";
import { assignRoles, canonKey, claimIssues, claimSensitive, findDuplicates, heuristicIntent, opportunityFrom, priorityFor, relevance, similarTopic } from "../../src/lib/seo/keyword-rules.ts";
import { clicheHits, fleschEase, headingProblems, repetitionRatio } from "../../src/lib/seo/content-rules.ts";
import { strategySeeds } from "../../src/lib/seo/strategy.ts";

const zero: Usage = { dayRequests: 0, monthRequests: 0, dayTokens: 0, monthTokens: 0, dayCredits: 0, monthCredits: 0 };

test("routing: bulk work prefers Groq, reasoning prefers Gemini, each falls back to the other", () => {
  assert.deepEqual(tasks["keyword.classify"].prefer, ["groq", "gemini"]);
  assert.deepEqual(tasks["content.brief"].prefer, ["gemini", "groq"]);
  assert.equal(taskFor("keyword_clustering", "research"), "keyword.cluster");
  assert.equal(taskFor("article_writing", "writing"), "content.longform");
  assert.equal(taskFor(undefined, "audit"), "seo.issue_classify");
  assert.equal(taskFor("unknown_purpose", "research"), "analysis.general");
  assert.ok(isTask("report.final") && !isTask("nope"));
});

test("model choice comes only from the provider's live list and never picks Pro or non-text models", () => {
  const gem = ["gemini-2.5-pro", "gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-embedding-001", "imagen-4", "gemini-2.0-flash"];
  assert.equal(pickModel("gemini", "heavy", gem), "gemini-2.5-flash");
  assert.equal(pickModel("gemini", "light", gem), "gemini-2.5-flash-lite");
  assert.equal(pickModel("gemini", "heavy", ["gemini-2.5-pro"]), null);
  assert.equal(pickModel("gemini", "heavy", []), null, "no live list → no guess");
  const groq = ["llama-3.3-70b-versatile", "llama-3.1-8b-instant"];
  assert.equal(pickModel("groq", "light", groq), "llama-3.1-8b-instant");
  assert.equal(pickModel("groq", "heavy", groq), "llama-3.3-70b-versatile");
  assert.equal(pickModel("groq", "heavy", groq, "not-in-list"), "llama-3.3-70b-versatile", "an override missing from the live list is ignored");
});

test("quota: priority reserves capacity and exhausted budgets say which provider, scope and when it resets", () => {
  const b = defaultBudgets.groq; // 300 requests/day
  const u = { ...zero, dayRequests: 250 };
  assert.equal(quotaDecision("groq", b, u, { tokens: 100, credits: 0 }, "critical").ok, true);
  const low = quotaDecision("groq", b, u, { tokens: 100, credits: 0 }, "low"); // low may use 60% = 180
  assert.equal(low.ok, false);
  if (!low.ok) { assert.equal(low.scope, "daily"); assert.match(low.reason, /groq daily requests budget reached/); assert.equal(low.retryAt.getUTCHours(), 0); }
  const month = quotaDecision("groq", b, { ...zero, monthRequests: 6000 }, { tokens: 1, credits: 0 }, "critical");
  assert.equal(month.ok, false);
  if (!month.ok) assert.equal(month.retryAt.getUTCDate(), 1);
  assert.equal(quotaDecision("tavily", defaultBudgets.tavily, { ...zero, dayCredits: 24 }, { tokens: 0, credits: 2 }, "high").ok, false, "advanced search would exceed 90% of 25");
  assert.equal(quotaDecision("groq", { ...b, dailyRequests: null, monthlyRequests: null, dailyTokens: null, monthlyTokens: null }, { ...zero, dayRequests: 9e6 }, { tokens: 9e9, credits: 0 }, "low").ok, true, "null = no internal limit");
});

test("errors: rate limits retry, daily quota and auth do not", () => {
  assert.equal(classifyError(429, "Rate limit reached for model x in organization on tokens per minute (TPM)"), "rate_limit");
  assert.equal(classifyError(429, "Rate limit reached on tokens per day (TPD): Limit 100000"), "daily_quota");
  assert.equal(classifyError(429, "Quota exceeded for metric generate_content_free_tier_requests, limit: 0 PerDay"), "daily_quota");
  assert.equal(classifyError(503, "overloaded"), "transient");
  assert.equal(classifyError(401, "bad key"), "auth");
  assert.equal(classifyError(400, "API key not valid"), "auth");
  assert.equal(classifyError(404, "model not found"), "not_found");
  assert.equal(classifyError(null, "fetch failed"), "network");
  assert.equal(classifyError(null, "x", true), "timeout");
  assert.ok(retryable("rate_limit") && retryable("transient") && !retryable("auth") && !retryable("daily_quota") && !retryable("bad_request"));
});

test("backoff is exponential, capped, honours Retry-After and gives up on long waits", () => {
  const z = () => 0;
  assert.equal(backoffMs(0, null, 8000, 0.2, z), 1000);
  assert.equal(backoffMs(1, null, 8000, 0.2, z), 2000);
  assert.equal(backoffMs(2, null, 8000, 0.2, z), 4000);
  assert.equal(backoffMs(5, null, 8000, 0.2, z), 8000);
  assert.equal(backoffMs(0, 3000, 8000, 0.2, z), 3000);
  assert.equal(backoffMs(0, 30_000, 8000, 0.2, z), null, "a long Retry-After means fall back, do not wait here");
});

test("provider durations, cache keys and token estimates", () => {
  assert.equal(parseDuration("2m59.56s"), 179_560);
  assert.equal(parseDuration("7.66s"), 7660);
  assert.equal(parseDuration("1h2m"), 3_720_000);
  assert.equal(parseDuration("350ms"), 350);
  assert.equal(parseDuration(undefined), null);
  assert.equal(cacheKey("t", undefined, "p", true), cacheKey("t", undefined, "p", true));
  assert.notEqual(cacheKey("t", undefined, "p", true), cacheKey("t", undefined, "p", false));
  assert.notEqual(cacheKey("t", "sys", "p", true), cacheKey("t", undefined, "p", true));
  assert.ok(estimateTokens("x".repeat(4000), undefined, 1000) >= 1500);
  assert.deepEqual(parseJson<{ a: number }>('```json\n{"a":1}\n```'), { a: 1 });
  assert.deepEqual(parseJson<{ a: number }>('Sure! {"a":2} done'), { a: 2 });
  assert.throws(() => parseJson("no json here"));
});

test("keywords: duplicates ignore order, plural, stop-words and Bangalore/Bengaluru", () => {
  assert.equal(canonKey("Best AI Courses in Bangalore"), canonKey("ai course bengaluru"));
  assert.equal(canonKey("web app development company"), canonKey("web application development companies"));
  assert.notEqual(canonKey("python course"), canonKey("java course"));
  const d = (id: string, term: string, extra = {}) => ({ id, term, status: "NEW", isSeed: false, score: null as number | null, createdAt: new Date(2026, 0, Number(id.slice(1))), ...extra });
  const dups = findDuplicates([d("a1", "ai course bangalore"), d("a2", "ai courses in bengaluru", { score: 60 }), d("a3", "bengaluru ai course", { status: "TARGETED" }), d("a4", "python training")]);
  assert.equal(dups.get("a1"), "a3"); assert.equal(dups.get("a2"), "a3"); assert.equal(dups.has("a3"), false); assert.equal(dups.has("a4"), false);
});

test("keywords: rule-based intent, relevance, roles, priorities and Search Console opportunities", () => {
  assert.equal(heuristicIntent("what is generative ai"), "informational");
  assert.equal(heuristicIntent("custom software development company bengaluru"), "commercial");
  assert.equal(heuristicIntent("erp development cost"), "transactional");
  assert.equal(heuristicIntent("blue sky"), null);
  assert.ok(relevance("generative ai course bengaluru") >= 0.9);
  assert.equal(relevance("best pizza recipe"), 0);
  const roles = assignRoles([{ id: "1", cluster: "AI", score: 40, isSeed: false }, { id: "2", cluster: "ai", score: 70, isSeed: false }, { id: "3", cluster: null, score: 99, isSeed: false }]);
  assert.equal(roles.get("2"), "PRIMARY"); assert.equal(roles.get("1"), "SECONDARY"); assert.equal(roles.has("3"), false);
  assert.deepEqual([priorityFor(80, false), priorityFor(55, false), priorityFor(10, false), priorityFor(null, true), priorityFor(null, false)], [1, 2, 5, 3, 4]);
  assert.equal(opportunityFrom({ query: "q", clicks: 1, impressions: 200, position: 8 })?.kind, "low-ctr");
  assert.equal(opportunityFrom({ query: "q", clicks: 5, impressions: 40, position: 6 })?.kind, "near-page-one");
  assert.equal(opportunityFrom({ query: "q", clicks: 0, impressions: 30, position: 14 })?.kind, "page-two");
  assert.equal(opportunityFrom({ query: "q", clicks: 0, impressions: 3, position: 5 }), null, "too little data");
  assert.ok(similarTopic("Python for beginners: a practical learning path", "A practical learning path for Python beginners"));
  assert.equal(similarTopic("Python for beginners", "Kubernetes autoscaling"), false);
});

test("claims guard flags unverified free-internship, VTU, placement and certification claims but allows plain wording", () => {
  assert.ok(claimIssues("We offer a free internship for all students").length);
  assert.ok(claimIssues("Our VTU approved internship programme").length);
  assert.ok(claimIssues("100% placement guaranteed").length);
  assert.ok(claimIssues("Our hiring partners include leading firms").length);
  assert.ok(claimIssues("ISO 9001 certified company").length);
  assert.deepEqual(claimIssues("Learn Python through weekly projects and mentor feedback in Bengaluru."), []);
  assert.ok(claimSensitive("free vtu internship") && !claimSensitive("python course"));
});

test("strategy seeds cover all 21 business areas (18 plus Poland/Warsaw, brand and AR/VR/XR) and carry no claims", () => {
  const seeds = strategySeeds();
  assert.equal(new Set(seeds.map((s) => s.area)).size, 21);
  assert.ok(seeds.filter((s) => claimIssues(s.term).length).every((s) => claimSensitive(s.term)), "only demand-targeting terms mention free access; none assert a claim");
  assert.equal(new Set(seeds.map((s) => canonKey(s.term))).size, seeds.length, "no duplicate seeds");
});

test("content rules: clichés, repetition, readability, headings", () => {
  assert.ok(clicheHits("In today's fast-paced world we delve into AI.") >= 2);
  assert.equal(clicheHits("Write a small script and run it."), 0);
  const rep = Array.from({ length: 10 }, (_, i) => `Our team helps you with topic ${i} today.`).join(" ");
  assert.ok(repetitionRatio(rep) > 0.9);
  assert.equal(fleschEase("Short."), null);
  const easy = "Run the script. Read the output. Change one value. Run it again. Notice the change. Keep notes on each result. This is how you learn quickly and clearly. Small steps help you see cause and effect in every program you write for practice. Then try the next small idea.";
  assert.equal(typeof fleschEase(`${easy} ${easy}`), "number");
  assert.deepEqual(headingProblems(["Intro", "Intro"]), ["two sections share the same heading"]);
});
