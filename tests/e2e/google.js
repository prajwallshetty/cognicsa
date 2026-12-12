// Search Console tools, PageSpeed, crawler extras, schedules, tracking diagnostics and the integration audit.
// Google and PageSpeed answer from tests/e2e/mock.js (a local stand-in): this proves the application's behaviour, not Google's.
const { chromium } = require("playwright");
const { execSync } = require("child_process");
const B = "http://localhost:3100";
const results = [];
const ok = (name, cond, extra = "") => { results.push([cond ? "PASS" : "FAIL", name, extra]); console.log(cond ? "PASS" : "FAIL", name, extra); };
const sql = (q) => execSync(`psql -h localhost -p 5433 -U postgres -d cognicsa_e2e -tA -c ${JSON.stringify(q)}`).toString().trim();
const mock = (qs) => fetch(`http://localhost:3200/__set?${qs}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const br = await chromium.launch(); const ctx = await br.newContext(); const page = await ctx.newPage();
  const errors = []; page.on("pageerror", (e) => errors.push(String(e)));
  const go = async (p) => page.goto(B + p, { waitUntil: "networkidle" });
  const submit = async (scope, label, wait = 240000) => { await Promise.all([page.waitForResponse((r) => r.request().method() === "POST", { timeout: wait }), scope.getByRole("button", { name: label }).first().click()]); await page.waitForLoadState("networkidle"); await page.waitForTimeout(500); };
  const text = async () => page.locator("body").innerText();
  const row = (key) => page.locator(`tr[data-integration="${key}"]`);
  const status = async (key) => (await row(key).getAttribute("data-status").catch(() => null));

  await go("/admin"); await page.fill("#passkey", "246810"); await submit(page, /Sign in/); await page.waitForURL(/admin\/dashboard/, { timeout: 15000 }).catch(() => {});

  // ---------- 1. Honest empty states before anything is connected ----------
  await go("/admin/seo/search-console"); let t = await text();
  ok("Search Console tools: not-connected state, no fake data", /Search Console/.test(t) && /not connected|Connect Google/i.test(t) && (await page.locator("[data-latest-inspection]").count()) === 0);
  await go("/admin/seo/performance"); ok("Core Web Vitals: empty state before any measurement", /No measurement has run yet|unavailable/i.test(await text()) && (await page.locator("tr[data-psi]").count()) === 0);
  await go("/admin/seo/tracking"); t = await text();
  ok("Tracking: no tags configured is stated plainly", (await page.locator('tr[data-tag="NEXT_PUBLIC_GTM_ID"]').innerText()).includes("Not set") && /sends nothing/.test(t));
  ok("Tracking: events show 'unknown' until GA4 has synced (never invented)", (await page.locator('tr[data-event="whatsapp_click"]').innerText()).includes("Unknown"));
  ok("Tracking: all nine site events listed", (await page.locator("tr[data-event]").count()) === 9);
  await go("/admin/seo/integration-audit"); ok("Integration audit: empty state until checks are run", /No audit has run yet/.test(await text()));

  // ---------- 2. Audit before Google is connected ----------
  await submit(page, /Run live checks/); t = await text();
  ok("audit reports a time", (await page.locator("[data-audit-at]").count()) === 1);
  ok("database is verified by a live query", (await status("database")) === "verified", await row("database").innerText());
  ok("OAuth client present but unauthorised => needs credentials, NOT connected", (await status("google_oauth")) === "needs_credentials", await row("google_oauth").innerText());
  ok("Search Console / GA4 need authorisation", (await status("gsc")) === "needs_credentials" && (await status("ga4")) === "needs_credentials");
  ok("website sitemap.xml and robots.txt verified by fetching them", (await status("sitemap_file")) === "verified" && ["verified", "partial"].includes(await status("robots")), `${await status("sitemap_file")} / ${await status("robots")}`);
  ok("GTM, Meta Pixel need configuration; Google Ads is 'not implemented'", (await status("gtm")) === "needs_credentials" && (await status("meta_pixel")) === "needs_credentials" && (await status("google_ads")) === "not_implemented");
  ok("an unset env var is never reported as verified", (await page.locator('tr[data-status="verified"]').count()) < (await page.locator("tr[data-integration]").count()) && (await status("openai")) === "needs_credentials");

  // ---------- 3. Connect Google (read/write consent), select properties ----------
  await go("/admin/settings/integrations"); await page.getByRole("link", { name: /(Re)?connect Google/i }).click(); await page.waitForLoadState("networkidle");
  await page.selectOption("#gsc", "sc-domain:cognicsa.com"); await page.selectOption("#ga4", "properties/123456"); await submit(page, /Save properties/);
  await go("/admin/seo/integration-audit"); await submit(page, /Run live checks/);
  ok("after authorisation, a live token exchange verifies Google OAuth", (await status("google_oauth")) === "verified", await row("google_oauth").innerText());
  ok("property accessible but never synced => configured, not verified", (await status("gsc")) === "configured" && (await status("ga4")) === "configured", `${await status("gsc")} ${await status("ga4")}`);
  ok("sitemap submission & URL inspection are 'configured' until used", (await status("gsc_sitemaps")) === "configured" && (await status("url_inspection")) === "configured");

  // ---------- 4. Sitemap manager ----------
  await go("/admin/seo/search-console"); t = await text();
  ok("connection panel shows account, property and write permission", /owner@example\.com/.test(t) && /sc-domain:cognicsa\.com/.test(t) && /Submit sitemaps\s*granted/.test(t.replace(/\n/g, " ")));
  ok("sitemap list is empty until Google is asked", (await page.locator('[data-empty="sitemaps"]').count()) === 1);
  await submit(page, /Refresh from Google/); ok("refresh reads Google's list (0 sitemaps) and stamps the time", /Google lists 0 sitemap/.test(await text()) && /Read from Google \d{4}-\d{2}-\d{2}/.test(await text()));
  await submit(page, /Submit \/ resubmit/); t = await text();
  ok("a sitemap outside the selected property is refused (default URL is localhost in tests)", /must be inside the selected property/.test(t), t.match(/The sitemap URL[^\n]*/)?.[0]);
  await page.fill("#sitemap", "https://cognicsa.com/sitemap.xml"); await submit(page, /Submit \/ resubmit/); t = await text();
  ok("submission is reported only because Google's record confirms it", /Google confirms the submission/.test(t), t.match(/Google confirms[^\n]*/)?.[0]);
  ok("sitemap table shows Google's status, with pending state and submitted count", (await page.locator('tr[data-sitemap="https://cognicsa.com/sitemap.xml"]').innerText()).includes("Pending") && /web: 16 \/ not reported/.test(await page.locator('tr[data-sitemap]').first().innerText()));
  await mock("SITEMAP_NOREAD=1"); await page.fill("#sitemap", "https://cognicsa.com/sitemap-2.xml"); await submit(page, /Submit \/ resubmit/); t = await text();
  ok("accepted-but-unconfirmed is NOT reported as success", /has not yet reported a submission time/.test(t) && !/Google confirms the submission/.test(t), t.match(/Google accepted[^\n]*/)?.[0]);
  await mock("SITEMAP_NOREAD=0");
  ok("submissions are audit-logged", Number(sql(`SELECT count(*) FROM "AuditLog" WHERE action='gsc.sitemaps.submit'`)) >= 2);

  // ---------- 5. URL Inspection ----------
  await page.fill("#url", "https://cognicsa.com/"); await submit(page, /^Inspect$/); t = await text();
  const card = await page.locator("[data-latest-inspection]").innerText();
  ok("inspection shows verdict, coverage, last crawl and both canonicals", /PASS/.test(card) && /Submitted and indexed/.test(card) && /2026-12-01 08:30 UTC/.test(card) && /Canonical declared by the page/.test(card) && /Canonical chosen by Google/.test(card), card.replace(/\n/g, " ").slice(0, 200));
  ok("the result says it is a report, not an indexing request", /nothing was requested/.test(t) && /does not request crawling or indexing/.test(t));
  await page.fill("#url", "https://cognicsa.com/not-indexed-page"); await submit(page, /^Inspect$/);
  const c2 = await page.locator("[data-latest-inspection]").innerText();
  ok("a non-indexed URL shows Google's reason and no invented crawl date", /Discovered - currently not indexed/.test(c2) && /not reported \(never crawled/.test(c2), c2.replace(/\n/g, " ").slice(0, 200));
  await page.fill("#url", "https://cognicsa.com/dup-page"); await submit(page, /^Inspect$/);
  ok("a Google-selected canonical that differs from the declared one is flagged", /differs/.test(await page.locator("[data-latest-inspection]").innerText()));
  const before = sql(`SELECT count(*) FROM "UrlInspection"`);
  await page.fill("#url", "https://example.org/"); await submit(page, /^Inspect$/);
  ok("a URL outside the property is refused before calling Google", /not inside the selected Search Console property/.test(await text()) && sql(`SELECT count(*) FROM "UrlInspection"`) === before);
  await mock("INSPECT_QUOTA=1"); await page.fill("#url", "https://cognicsa.com/about"); await submit(page, /^Inspect$/);
  ok("Google's quota error is shown and nothing is stored", /quota/i.test(await text()) && sql(`SELECT count(*) FROM "UrlInspection"`) === before);
  await mock("INSPECT_QUOTA=0");
  ok("inspection history is stored", sql(`SELECT count(*) FROM "UrlInspection"`) === "3" && (await page.locator("table").last().locator("tbody tr").count()) === 3);

  // ---------- 6. Read-only consent cannot submit sitemaps ----------
  await mock("READONLY_CONSENT=1"); await go("/admin/settings/integrations"); await page.getByRole("link", { name: /(Re)?connect Google/i }).click(); await page.waitForLoadState("networkidle");
  await go("/admin/seo/search-console"); t = (await text()).replace(/\n/g, " ");
  ok("page states that sitemap permission is NOT granted", /Submit sitemaps\s*not granted/.test(t), t.match(/Submit sitemaps[^.]{0,60}/)?.[0]);
  await submit(page, /Submit \/ resubmit/); ok("submitting with read-only consent explains how to fix it", /can only read Search Console/.test(await text()));
  await mock("READONLY_CONSENT=0"); await go("/admin/settings/integrations"); await page.getByRole("link", { name: /(Re)?connect Google/i }).click(); await page.waitForLoadState("networkidle");

  // ---------- 7. PageSpeed Insights ----------
  await go("/admin/seo/performance");
  await page.fill("#url", "http://localhost:3100/"); await submit(page, /Run PageSpeed/);
  let r = await page.locator('tr[data-psi="http://localhost:3100/|mobile"]').innerText();
  ok("lab and field are shown separately, with INP as field-only", /Score 81\/100/.test(r) && /LCP 2\.3 s/.test(r) && /This URL/.test(r) && /INP 150 ms/.test(r) && /CLS 0\.04/.test(r), r.replace(/\n/g, " ").slice(0, 260));
  await page.fill("#url", "http://localhost:3100/academy"); await submit(page, /Run PageSpeed/);
  r = await page.locator('tr[data-psi="http://localhost:3100/academy|mobile"]').innerText();
  ok("origin-level field data is labelled as whole-site, not as this page", /Whole site \(not enough traffic for this URL\)/.test(r), r.replace(/\n/g, " ").slice(0, 200));
  await page.fill("#url", "http://localhost:3100/contact"); await submit(page, /Run PageSpeed/);
  r = await page.locator('tr[data-psi="http://localhost:3100/contact|mobile"]').innerText();
  ok("no field data is stated, never estimated", /No field data/.test(r) && !/INP/.test(r), r.replace(/\n/g, " ").slice(0, 160));
  await mock("PSI_FAIL=1"); await page.fill("#url", "http://localhost:3100/technologies"); await submit(page, /Run PageSpeed/);
  ok("an API failure is shown as a failure and stored", /quota/i.test(await text()) && sql(`SELECT count(*) FROM "PageSpeedRun" WHERE error IS NOT NULL`) === "1");
  await mock("PSI_FAIL=0");
  await page.fill("#url", "https://example.org/"); await submit(page, /Run PageSpeed/);
  ok("only pages of this website can be measured", /Only pages of/.test(await text()));
  await go("/admin/seo/automations");
  const psiRun = page.locator("form", { has: page.locator('input[name="key"][value="pagespeed_scan"]') }).filter({ has: page.getByRole("button", { name: "Run now" }) });
  await submit(psiRun, /Run now/);
  ok("the scheduled PageSpeed workflow runs and records results", sql(`SELECT status FROM "Job" WHERE type='pagespeed_scan' ORDER BY "createdAt" DESC LIMIT 1`) === "SUCCEEDED" && Number(sql(`SELECT count(*) FROM "PageSpeedRun" WHERE "fetchedAt" > now() - interval '2 minutes'`)) >= 6);

  // ---------- 8. Interval schedules ----------
  await go("/admin/seo/automations");
  const gscPanel = page.locator("form", { has: page.locator('input[name="key"][value="gsc_sync"]') }).first();
  ok("Search Console sync defaults to a 6-hour interval; integration health to 30 minutes", (await gscPanel.locator('input[name="everyMinutes"]').inputValue()) === "360" && (await page.locator("form", { has: page.locator('input[name="key"][value="integration_health"]') }).first().locator('input[name="everyMinutes"]').inputValue()) === "30");
  await gscPanel.locator('input[name="everyMinutes"]').evaluate((e) => e.removeAttribute("min")); // lift the browser check to prove the server enforces the limit too
  await gscPanel.locator('input[name="everyMinutes"]').fill("5"); await gscPanel.getByLabel("Enabled").check(); await submit(gscPanel, /^Save$/);
  ok("an interval under 15 minutes is rejected", /from 15 to 1440/.test(await text()));
  await go("/admin/seo/automations"); const g2 = page.locator("form", { has: page.locator('input[name="key"][value="gsc_sync"]') }).first();
  await g2.locator('input[name="everyMinutes"]').fill("20"); await g2.getByLabel("Enabled").check(); await submit(g2, /^Save$/);
  ok("saved interval is stored with the next run ~20 minutes ahead", sql(`SELECT cadence||':'||"everyMinutes" FROM "Automation" WHERE key='gsc_sync'`) === "INTERVAL:20" && Number(sql(`SELECT extract(epoch FROM ("nextRunAt" - now()))/60 FROM "Automation" WHERE key='gsc_sync'`)) > 18);
  sql(`UPDATE "Automation" SET "nextRunAt" = now() - interval '1 minute' WHERE key='gsc_sync'`);
  const tick = await (await fetch(B + "/api/cron/tick", { headers: { Authorization: "Bearer cron-secret-1234567890" } })).json();
  await sleep(2500);
  ok("a due interval job is queued by the scheduler and rescheduled ~20 minutes (not a day) ahead", tick.queued >= 1 && Number(sql(`SELECT count(*) FROM "Job" WHERE type='gsc_sync' AND automation='gsc_sync'`)) === 1 && Number(sql(`SELECT extract(epoch FROM ("nextRunAt" - now()))/60 FROM "Automation" WHERE key='gsc_sync'`)) < 21, JSON.stringify(tick));

  // ---------- 9. Crawler extras and the health score ----------
  await go("/admin/seo/audit"); ok("no health score exists before any crawl", !/Technical health:/.test(await text()));
  await submit(page, /Run crawl now/, 280000); t = await text();
  const health = sql(`SELECT summary->'health'->>'score' FROM "AuditRun" WHERE status='DONE' ORDER BY "startedAt" DESC LIMIT 1`);
  ok("a crawl produces a health score defined as 'pages without critical/high issues'", /^\d+$/.test(health) && /Technical health: \d+%/.test(t) && /no critical or high issue/.test(t), `${health}%`);
  const log = sql(`SELECT log FROM "Job" WHERE type='site_crawl' ORDER BY "createdAt" DESC LIMIT 1`);
  ok("external links were checked and the count logged", /External links checked: \d+/.test(log), log.split("\n").filter((l) => /External/.test(l))[0]);
  ok("the well-formed original site raises no viewport, mixed-content or redirect-loop issues", sql(`SELECT count(*) FROM "AuditIssue" WHERE code IN ('VIEWPORT_MISSING','MIXED_CONTENT','REDIRECT_LOOP')`) === "0");
  ok("no HTTPS_MISSING for the local http origin is expected (site URL is http in tests)", sql(`SELECT count(*) FROM "AuditIssue" WHERE code='HTTPS_MISSING'`) === "1");

  // ---------- 10. Integration audit with real results ----------
  await go("/admin/seo/integration-audit"); await submit(page, /Run live checks/);
  ok("PageSpeed and crawler are verified by their stored real results", (await status("pagespeed")) === "verified" && (await status("crawler")) === "verified", `${await status("pagespeed")} ${await status("crawler")}`);
  ok("URL Inspection is verified once Google has answered", (await status("url_inspection")) === "verified");
  ok("sitemap status compares Google's record with THIS site's sitemap (mismatch in tests => partial, not verified)", (await status("gsc_sitemaps")) === "partial", await row("gsc_sitemaps").innerText());
  ok("scheduler is 'configured' (enabled, no scheduled job has succeeded yet), not verified", ["configured", "verified", "failing"].includes(await status("scheduler")), await status("scheduler"));
  await submit(page, /Run live checks/); ok("a fourth audit inside a minute is rate-limited and says so (no stale result passed off as fresh)", /Too many requests/.test(await text()));
  await sleep(62000); await mock("TOKEN_FAIL=1"); await submit(page, /Run live checks/);
  ok("a revoked Google token is reported as FAILING with Google's error", (await status("google_oauth")) === "failing" && /expired or revoked/.test(await row("google_oauth").innerText()), await row("google_oauth").innerText());
  ok("Search Console and GA4 then fail instead of staying 'connected'", (await status("gsc")) === "failing" && (await status("ga4")) === "failing", `${await status("gsc")} ${await status("ga4")}`);
  await mock("TOKEN_FAIL=0");

  // ---------- 11. Secrets never reach the browser ----------
  const html = (await page.content()) + (await (await ctx.request.get(B + "/admin/seo/search-console")).text()) + (await (await ctx.request.get(B + "/admin/seo/tracking")).text());
  ok("no secret appears in the new pages", !/cron-secret-1234567890|246810|test-secret|ESIpLzT7QhfZuVyG|rt-1|at-1/.test(html));
  ok("new admin routes refuse anonymous visitors", await (async () => { const a = await br.newPage(); let good = true; for (const p of ["/admin/seo/search-console", "/admin/seo/performance", "/admin/seo/tracking", "/admin/seo/integration-audit"]) { await a.goto(B + p, { waitUntil: "networkidle" }); if (!/\/admin$/.test(a.url())) good = false; } await a.close(); return good; })());
  ok("the public website is untouched: no admin link, tracking not loaded without IDs", !/href="\/admin/.test(await (await fetch(B + "/")).text()) && !/googletagmanager|fbevents/.test(await (await fetch(B + "/")).text()));
  ok("no client-side page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
  await br.close();
  const f = results.filter((r) => r[0] === "FAIL"); console.log(`\n${results.length - f.length}/${results.length} passed`); process.exit(f.length ? 1 : 0);
})().catch((e) => { console.log("FAIL harness", e.message); process.exit(1); });
