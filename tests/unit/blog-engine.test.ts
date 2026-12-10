import test from "node:test";
import assert from "node:assert/strict";
import {
  autoPublishBlock, blogCategories, closest, companyClaims, contentHash, copiedPassages, defaultBlogSettings, feeds, normaliseSettings, parseFeed, safeUrl,
  scoreTopic, sensitiveReason, similarity, sourceTypeOf, supportsTopic, trendOf, unsupportedFigures, unsupportedQuotes,
} from "../../src/lib/blog-engine/rules.ts";

const now = new Date("2026-12-10T00:00:00Z");
const sig = (url: string, publishedAt: string | null, type: "official" | "web" | "publication" = "official") => ({ url, publishedAt, type });

test("17 categories, every one mapped to a public blog category", () => {
  assert.equal(blogCategories.length, 17);
  const publicIds = ["artificial-intelligence", "software-engineering", "embedded-systems", "industrial-automation", "digital-transformation", "training-and-careers", "innovation"];
  for (const c of blogCategories) assert.ok(publicIds.includes(c.publicCategory), c.id);
  for (const f of feeds) assert.ok(blogCategories.some((c) => c.id === f.category), f.name);
});

test("RSS and Atom are parsed; bad links are dropped and missing dates stay null", () => {
  const rss = `<rss><channel><item><title>One &amp; two</title><link>https://example.com/a?utm_source=x</link><pubDate>Tue, 08 Dec 2026 10:00:00 GMT</pubDate><description><![CDATA[<p>Hello <b>world</b></p>]]></description></item><item><title>Bad</title><link>javascript:alert(1)</link></item></channel></rss>`;
  const [a, ...rest] = parseFeed(rss, feeds[0]);
  assert.equal(rest.length, 0);
  assert.equal(a.title, "One & two");
  assert.equal(a.url, "https://example.com/a");
  assert.equal(a.publishedAt, "2026-12-08T10:00:00.000Z");
  assert.equal(a.summary, "Hello world");
  const atom = `<feed><entry><title>Atom item</title><link rel="self" href="https://example.com/feed"/><link rel="alternate" href="https://example.com/post"/></entry></feed>`;
  const [b] = parseFeed(atom, feeds[0]);
  assert.equal(b.url, "https://example.com/post");
  assert.equal(b.publishedAt, null);
});

test("only public web addresses are accepted", () => {
  for (const bad of ["file:///etc/passwd", "http://localhost/x", "http://127.0.0.1/", "https://user:pw@example.com/", "not a url"]) assert.equal(safeUrl(bad), null, bad);
  assert.equal(safeUrl("https://docs.python.org/3/#x"), "https://docs.python.org/3/");
  assert.equal(sourceTypeOf("https://blog.python.org/x"), "official");
  assert.equal(sourceTypeOf("https://www.cisa.gov/x"), "government");
  assert.equal(sourceTypeOf("https://someblog.example/x"), "web");
});

test("trending needs two independent recent sites, never a model's say-so", () => {
  assert.equal(trendOf([], now), "evergreen");
  assert.equal(trendOf([sig("https://a.com/1", "2026-12-08"), sig("https://a.com/2", "2026-12-09")], now), "recent");
  assert.equal(trendOf([sig("https://a.com/1", "2026-12-08"), sig("https://b.com/2", "2026-12-09")], now), "trending");
  assert.equal(trendOf([sig("https://a.com/1", "2026-09-01"), sig("https://b.com/2", "2026-09-01")], now), "evergreen");
});

test("score is explainable and leaves unmeasured parts out instead of guessing", () => {
  const w = defaultBlogSettings.weights;
  const strong = scoreTopic({ category: "tech-careers", intent: "informational", signals: [sig("https://a.com/1", "2026-12-09"), sig("https://b.com/1", "2026-12-09")], impressions: null, serviceOverlap: 0.8, similarity: 0 }, w, now);
  const weak = scoreTopic({ category: "saas-enterprise", intent: null, signals: [sig("https://a.com/1", "2026-11-01", "web")], impressions: null, serviceOverlap: 0, similarity: 0.5 }, w, now);
  assert.ok(strong.score > weak.score);
  assert.ok(strong.score >= 0 && strong.score <= 100);
  assert.equal(strong.parts.find((p) => p.key === "demand")!.value, null);
  const used = strong.parts.filter((p) => p.value != null);
  assert.equal(strong.score, Math.round(used.reduce((a, p) => a + p.value! * p.weight, 0) / used.reduce((a, p) => a + p.weight, 0)));
  const evergreen = scoreTopic({ category: "tech-careers", intent: "informational", signals: [], impressions: null, serviceOverlap: 1, similarity: 0 }, w, now);
  assert.deepEqual(evergreen.parts.filter((p) => p.value == null).map((p) => p.key), ["recency", "corroboration", "demand", "reliability"]);
});

test("duplicates are found by word overlap", () => {
  assert.equal(similarity("agent python guide", "agent python guide"), 1);
  assert.equal(similarity("agent python", "vision camera"), 0);
  assert.equal(closest("agent build python", [{ label: "x", key: "agent python" }, { label: "y", key: "camera" }])!.label, "x");
  assert.equal(closest("zzz", [{ label: "x", key: "agent" }]), null);
});

test("a source must share distinctive words with the topic to count as evidence", () => {
  assert.ok(supportsTopic("arduino local language model", "run language model local on arduino board"));
  assert.ok(!supportsTopic("arduino local language model", "new ai model for developer"), "generic words do not count");
  assert.ok(!supportsTopic("kubernetes upgrade", "robot sound camera"));
});

test("sensitive subjects are recognised", () => {
  assert.match(sensitiveReason("AI for cancer diagnosis")!, /medical/);
  assert.match(sensitiveReason("Critical vulnerability exploited in router firmware")!, /security/);
  assert.match(sensitiveReason("Startup raises $40 million funding")!, /financial/);
  assert.equal(sensitiveReason("A beginner's roadmap to learning Python"), null);
});

test("copied text, unsupported figures, invented quotes and company claims are caught", () => {
  const source = "The new release adds a just in time compiler that makes some benchmarks 20% faster than before.";
  assert.ok(copiedPassages("We note the new release adds a just in time compiler that makes some benchmarks quicker.", [source]).ratio > 0);
  assert.equal(copiedPassages("Python now compiles hot code while it runs, which can speed things up noticeably.", [source]).ratio, 0);
  assert.deepEqual(unsupportedFigures("It is 20% faster.", [source]), []);
  assert.deepEqual(unsupportedFigures("Adoption grew 73% and the market is $5 billion.", [source]), ["73%", "$5 billion"]);
  assert.equal(unsupportedQuotes('An engineer said "this changes everything we know about compilers today".', [source]).length, 1);
  assert.deepEqual(unsupportedQuotes('The notes say "adds a just in time compiler that makes some benchmarks".', [source]), []);
  assert.ok(companyClaims("Our students have built many projects.").length);
  assert.ok(companyClaims("Cognicsa Academy offers internships.").length);
  assert.deepEqual(companyClaims("Students can learn this by building a small project."), []);
});

test("settings default to draft automation and are clamped", () => {
  assert.equal(normaliseSettings(undefined).mode, "draft");
  const s = normaliseSettings({ mode: "nonsense", draftsPerRun: 99, minQuality: 1, autoPublish: ["ai", "made-up"], weights: { academy: 500 } });
  assert.equal(s.mode, "draft");
  assert.equal(s.draftsPerRun, 3);
  assert.equal(s.minQuality, 50);
  assert.deepEqual(s.autoPublish, ["ai"]);
  assert.equal(s.weights.academy, 100);
  assert.equal(s.weights.recency, 15);
});

test("the content hash ignores JSON key order but not text", () => {
  const a = { title: "t", description: "d", intro: "i", sections: [{ h: "x", body: [{ code: "1", lang: "py" }] }], faqs: [{ q: "q", a: "a" }] };
  assert.equal(contentHash(a), contentHash({ ...a, sections: [{ body: [{ lang: "py", code: "1" }], h: "x" }], faqs: [{ a: "a", q: "q" }] }));
  assert.notEqual(contentHash(a), contentHash({ ...a, intro: "changed" }));
});

test("nothing is published without a matching approval", () => {
  const ok = { status: "APPROVED", approvedHash: "h", hash: "h", qualityPassed: true, sensitive: null, scheduledFor: null, category: "ai" };
  const auto = { ...defaultBlogSettings, mode: "autopublish" as const, autoPublish: ["ai"] };
  assert.equal(autoPublishBlock(ok, auto, now), null);
  assert.match(autoPublishBlock(ok, defaultBlogSettings, now)!, /off/, "default mode never auto-publishes");
  assert.match(autoPublishBlock({ ...ok, status: "IN_REVIEW" }, auto, now)!, /not approved/);
  assert.match(autoPublishBlock({ ...ok, approvedHash: null }, auto, now)!, /not approved/);
  assert.match(autoPublishBlock({ ...ok, hash: "other" }, auto, now)!, /edited/);
  assert.match(autoPublishBlock({ ...ok, qualityPassed: false }, auto, now)!, /quality/);
  assert.match(autoPublishBlock({ ...ok, sensitive: "medical" }, auto, now)!, /sensitive/);
  assert.match(autoPublishBlock({ ...ok, category: "robotics" }, auto, now)!, /category/);
  assert.match(autoPublishBlock(ok, { ...auto, paused: true }, now)!, /paused/);
  // A person scheduling an article is the approval, so a schedule works in draft mode too.
  assert.equal(autoPublishBlock({ ...ok, scheduledFor: new Date("2026-12-09") }, defaultBlogSettings, now), null);
  assert.match(autoPublishBlock({ ...ok, scheduledFor: new Date("2026-12-11") }, auto, now)!, /later/);
});
