import { test } from "node:test";
import assert from "node:assert/strict";
import { urlInProperty } from "../../src/lib/seo/property.ts";
import { technicalHealth } from "../../src/lib/seo/health.ts";
import { eventDestination, trackingWarnings } from "../../src/lib/seo/tracking.ts";

test("domain and URL-prefix properties accept only their own URLs", () => {
  assert.equal(urlInProperty("https://cognicsa.com/", "sc-domain:cognicsa.com"), true);
  assert.equal(urlInProperty("https://www.cognicsa.com/blog", "sc-domain:cognicsa.com"), true);
  assert.equal(urlInProperty("http://cognicsa.com/x", "sc-domain:cognicsa.com"), true, "a domain property covers http and https");
  assert.equal(urlInProperty("https://evilcognicsa.com/", "sc-domain:cognicsa.com"), false, "suffix lookalikes are not accepted");
  assert.equal(urlInProperty("https://cognicsa.com.evil.org/", "sc-domain:cognicsa.com"), false);
  assert.equal(urlInProperty("https://cognicsa.com/blog/a", "https://cognicsa.com/"), true);
  assert.equal(urlInProperty("https://www.cognicsa.com/", "https://cognicsa.com/"), false, "a URL-prefix property is exact about host and scheme");
  assert.equal(urlInProperty("javascript:alert(1)", "sc-domain:cognicsa.com"), false);
  assert.equal(urlInProperty("not a url", "sc-domain:cognicsa.com"), false);
});

test("technical health is null when nothing was crawled, never a default", () => {
  assert.equal(technicalHealth(0, [], []), null);
  assert.equal(technicalHealth(0, [], [{ severity: "CRITICAL", url: "https://x/" }]), null);
});

test("technical health counts pages with critical/high issues once, and ignores site-wide issues", () => {
  const pages = ["https://x/", "https://x/a", "https://x/b", "https://x/c"];
  const h = technicalHealth(4, pages, [
    { severity: "HIGH", url: "https://x/a" }, { severity: "CRITICAL", url: "https://x/a" }, // same page twice
    { severity: "MEDIUM", url: "https://x/b" }, { severity: "LOW", url: "https://x/c" },     // not severe
    { severity: "CRITICAL", url: "https://x/robots.txt" },                                   // site-wide, not a crawled page
  ]);
  assert.deepEqual([h?.score, h?.pagesWithSevereIssues], [75, 1]);
});

test("one event destination: GTM wins over GA4, and nothing is sent without either", () => {
  assert.equal(eventDestination({ gtm: "GTM-ABC123", ga4: "G-ABCDEF1234", metaPixel: null }), "gtm");
  assert.equal(eventDestination({ gtm: null, ga4: "G-ABCDEF1234", metaPixel: null }), "ga4");
  assert.equal(eventDestination({ gtm: null, ga4: null, metaPixel: "123456789" }), null);
});

test("tracking warnings flag double-counting and misconfiguration", () => {
  const none = trackingWarnings({ gtm: null, ga4: null, metaPixel: null }, { gtm: "", ga4: "", metaPixel: "" }, "https://cognicsa.com", "production");
  assert.deepEqual(none, []);
  const both = trackingWarnings({ gtm: "GTM-ABC123", ga4: "G-ABCDEF1234", metaPixel: "123456789" }, { gtm: "GTM-ABC123", ga4: "G-ABCDEF1234", metaPixel: "123456789" }, "https://cognicsa.com", "production");
  assert.equal(both.length, 2);
  assert.match(both[0], /GA4 ID/); assert.match(both[1], /Meta Pixel tag inside the GTM/);
  const bad = trackingWarnings({ gtm: null, ga4: null, metaPixel: null }, { gtm: "oops", ga4: "", metaPixel: "" }, "https://cognicsa.com", "production");
  assert.match(bad[0], /NEXT_PUBLIC_GTM_ID is set but is not in the expected format/);
  const dev = trackingWarnings({ gtm: "GTM-ABC123", ga4: null, metaPixel: null }, { gtm: "GTM-ABC123", ga4: "", metaPixel: "" }, "http://localhost:3000", "development");
  assert.equal(dev.length, 2);
});
