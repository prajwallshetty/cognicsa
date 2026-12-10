import test from "node:test";
import assert from "node:assert/strict";
import { diagnose, groupOf, hostProblems } from "../../src/lib/seo/indexing-rules.ts";
import { agg, BRAND_QUERIES, isBranded, matches } from "../../src/lib/seo/brand-rules.ts";
import { networkOf, socialCampaignUrl } from "../../src/lib/seo/social-rules.ts";
import { site } from "../../src/lib/site.ts";

const base = { origin: "https://cognicsa.com", host: "cognicsa.com" };
const alt = { origin: "https://www.cognicsa.com", host: "www.cognicsa.com" };
const probe = (status: number | null, location: string | null = null) => ({ url: "x", status, location });

test("official profiles: exactly LinkedIn and Instagram, with the URLs the team confirmed", () => {
  assert.deepEqual(site.social.map((s) => s.href), ["https://www.linkedin.com/company/cognicsa", "https://www.instagram.com/cognicsa/"]);
  assert.equal(site.contact.phone, "+48 729 495 004");
  assert.deepEqual([...site.areaServed], ["IN", "PL"]);
  assert.ok(site.locations.every((l) => !("street" in l)), "no street address is published");
});

test("host check: the declared host redirecting away is critical (the cause of 'URL is unknown to Google')", () => {
  const p = hostProblems(base, alt, probe(308, "https://www.cognicsa.com/"), probe(200));
  assert.equal(p[0].severity, "CRITICAL");
  assert.match(p[0].message, /redirects \(308\)/);
});

test("host check: apex 200 + www redirecting to it is clean", () => {
  assert.deepEqual(hostProblems(base, alt, probe(200), probe(307, "https://cognicsa.com/")), []);
});

test("host check: both hosts serving 200 is a duplicate-site problem; a wrong redirect target and an unreachable site are reported", () => {
  assert.equal(hostProblems(base, alt, probe(200), probe(200))[0].severity, "HIGH");
  assert.match(hostProblems(base, alt, probe(200), probe(308, "https://elsewhere.example/"))[0].message, /not to cognicsa\.com/);
  assert.equal(hostProblems(base, alt, { url: "x", status: null, location: null, error: "ENOTFOUND" }, probe(null))[0].severity, "CRITICAL");
  assert.equal(hostProblems(base, alt, probe(200), probe(null)).length, 0, "an unreachable alternate host is not itself a problem");
});

const rec = (o: object) => ({ verdict: null, coverageState: null, indexingState: null, robotsTxtState: null, pageFetchState: null, googleCanonical: null, userCanonical: null, sitemaps: null, ...o }) as never;

test("diagnosis: never indexed without Google's PASS; a missing inspection is 'not checked'", () => {
  assert.equal(diagnose(null).state, "NOT_CHECKED");
  assert.equal(diagnose(rec({ verdict: "PASS", coverageState: "Submitted and indexed", sitemaps: ["https://cognicsa.com/sitemap.xml"] })).state, "INDEXED");
  assert.equal(diagnose(rec({ verdict: "NEUTRAL", coverageState: "URL is unknown to Google" })).state, "NOT_INDEXED");
  assert.equal(diagnose(rec({ verdict: "VERDICT_UNSPECIFIED" })).state, "NOT_INDEXED");
});

test("diagnosis: exact cause and corrective action per Google field", () => {
  const unknown = diagnose(rec({ verdict: "NEUTRAL", coverageState: "URL is unknown to Google" }));
  assert.match(unknown.actions.join(" "), /not discovered/);
  const noindex = diagnose(rec({ verdict: "NEUTRAL", indexingState: "BLOCKED_BY_META_TAG", coverageState: "Excluded by ‘noindex’ tag" }));
  assert.match(noindex.actions.join(" "), /noindex/);
  assert.match(noindex.actions.join(" "), /intentional/, "noindex is never removed blindly");
  assert.equal(noindex.indexingAllowed, false);
  const robots = diagnose(rec({ verdict: "NEUTRAL", robotsTxtState: "DISALLOWED", pageFetchState: "BLOCKED_ROBOTS_TXT" }));
  assert.equal(robots.crawlAllowed, false);
  assert.match(robots.actions.join(" "), /robots\.txt blocks/);
  const canon = diagnose(rec({ verdict: "NEUTRAL", userCanonical: "https://cognicsa.com/", googleCanonical: "https://www.cognicsa.com/" }));
  assert.match(canon.actions.join(" "), /different host \(www\.cognicsa\.com\)/);
  assert.equal(diagnose(rec({ verdict: "NEUTRAL", userCanonical: "https://cognicsa.com/x", googleCanonical: "https://cognicsa.com/x/" })).actions.some((a) => /canonical/.test(a)), false, "a trailing slash alone is not a conflict");
  assert.match(diagnose(rec({ verdict: "FAIL", pageFetchState: "SERVER_ERROR" })).actions.join(" "), /5xx/);
  assert.match(diagnose(rec({ verdict: "NEUTRAL", coverageState: "Discovered - currently not indexed", sitemaps: ["s"] })).actions.join(" "), /not crawled it yet/);
});

test("URL groups follow the brief", () => {
  assert.equal(groupOf("/").key, "home");
  assert.equal(groupOf("/technologies/software-engineering").key, "software");
  assert.equal(groupOf("/technologies/artificial-intelligence").key, "ai");
  assert.equal(groupOf("/technologies/industrial-automation").key, "ai");
  assert.equal(groupOf("/technologies/digital-transformation").key, "digital");
  assert.equal(groupOf("/technologies/embedded-systems").key, "hardware");
  assert.equal(groupOf("/academy/programmes/ai-finishing-school").key, "training");
  assert.equal(groupOf("/blog/x").key, "blog");
  assert.equal(groupOf("/privacy").key, "other");
});

test("brand queries: branded detection and the six monitored searches", () => {
  assert.ok(isBranded("Cognicsa") && isBranded("cognicsa software") && isBranded("cogni csa".replace(" ", "")));
  assert.equal(isBranded("software company warsaw"), false);
  const find = (label: string) => BRAND_QUERIES.find((q) => q.label === label)!;
  assert.ok(matches("cognicsa", find("Cognicsa").all, find("Cognicsa").exact));
  assert.equal(matches("cognicsa software", find("Cognicsa").all, find("Cognicsa").exact), false, "the plain brand row is the exact brand search only");
  assert.ok(matches("cognicsa bengaluru", find("Cognicsa Bangalore").all));
  assert.ok(matches("cognicsa warszawa", find("Cognicsa Warsaw").all));
  assert.ok(matches("cognicsa ai services", find("Cognicsa AI").all));
  assert.equal(matches("cognicsa mail", find("Cognicsa AI").all), false, "'ai' matches as a word, not inside another word");
  assert.equal(matches("cognicsa poland", find("Cognicsa Warsaw").all), false);
});

test("aggregates are weighted by impressions and empty data stays empty", () => {
  const a = agg([{ query: "a", clicks: 2, impressions: 100, pos: 4 }, { query: "b", clicks: 0, impressions: 300, pos: 8 }]);
  assert.equal(a.impressions, 400); assert.equal(a.clicks, 2);
  assert.equal(a.position, 7); // (4*100 + 8*300) / 400
  assert.equal(a.ctr, 2 / 400);
  const none = agg([]);
  assert.deepEqual([none.ctr, none.position], [null, null]);
});

test("social: network detection and campaign links carry no personal data", () => {
  assert.equal(networkOf("linkedin.com"), "linkedin");
  assert.equal(networkOf("lnkd.in"), "linkedin");
  assert.equal(networkOf("l.instagram.com"), "instagram");
  assert.equal(networkOf("google"), null);
  const u = new URL(socialCampaignUrl("linkedin", "Launch Post #1!", "/technologies"));
  assert.equal(u.pathname, "/technologies");
  assert.equal(u.searchParams.get("utm_source"), "linkedin");
  assert.equal(u.searchParams.get("utm_medium"), "social");
  assert.equal(u.searchParams.get("utm_campaign"), "launch-post-1");
  assert.deepEqual([...u.searchParams.keys()].sort(), ["utm_campaign", "utm_medium", "utm_source"]);
});
