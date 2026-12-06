const { chromium } = require("playwright");
const B = "http://localhost:3100";
const results = [];
const ok = (name, cond, extra = "") => { results.push([cond ? "PASS" : "FAIL", name, extra]); console.log(cond ? "PASS" : "FAIL", name, extra); };
(async () => {
  const br = await chromium.launch(); const ctx = await br.newContext(); const page = await ctx.newPage();
  const errors = []; page.on("pageerror", (e) => errors.push(String(e))); page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  const go = async (p) => { const r = await page.goto(B + p, { waitUntil: "networkidle" }); return r; };
  const submit = async (scope, label) => { await Promise.all([page.waitForResponse((r) => r.request().method() === "POST", { timeout: 180000 }), scope.getByRole("button", { name: label }).first().click()]); await page.waitForLoadState("networkidle"); await page.waitForTimeout(700); };
  const text = async () => (await page.locator("body").innerText());

  // Auth gate
  await go("/admin/seo"); ok("unauthenticated is redirected to login/setup", /\/admin\/?(setup)?$/.test(page.url()), page.url());
  // Setup
  await go("/admin/setup");
  await page.fill("#name", "Test Owner"); await page.fill("#email", "owner@example.com"); await page.fill("#password", "correct-horse-battery"); await page.fill("#token", "wrong-token-000000000");
  await submit(page, /Create Super Admin/); ok("setup rejects wrong token", (await text()).includes("Setup token is incorrect"));
  await page.fill("#name", "Test Owner"); await page.fill("#email", "owner@example.com"); await page.fill("#token", "setup-token-1234567890"); await page.fill("#password", "correct-horse-battery"); await submit(page, /Create Super Admin/);
  await page.waitForURL(/admin\/dashboard/, { timeout: 15000 }).catch(() => {}); await page.waitForLoadState("networkidle"); ok("setup creates Super Admin and signs in", /admin\/dashboard/.test(page.url()), page.url());
  await go("/admin/seo"); ok("overview shows unconnected labels (no fabricated metrics)", /Search Console not connected/.test(await text()));
  // Logout / login
  await submit(page, /Sign out/); ok("sign out", /admin$/.test(page.url()));
  await page.fill("#email", "owner@example.com"); await page.fill("#password", "bad-password-zzzz"); await submit(page, /Sign in/); ok("bad password rejected", (await text()).includes("Incorrect email or password"));
  await page.fill("#password", "correct-horse-battery"); await submit(page, /Sign in/); await page.waitForURL(/admin\/dashboard/).catch(() => {}); await page.waitForLoadState("networkidle"); ok("login works", /admin\/dashboard/.test(page.url()));

  // AI control centre
  await go("/admin/settings/integrations");
  const openai = page.locator("div.rounded-\\[var\\(--radius-md\\)\\]", { hasText: "OpenAI" }).filter({ has: page.locator('input[name="key"]') }).first();
  await openai.locator('input[name="key"]').fill("sk-bad-key-xxxxxxxx"); await submit(openai, /Save & test/);
  ok("bad OpenAI key: saved but test fails with provider message", /Connection test FAILED.*Incorrect API key/.test(await text()), "");
  await go("/admin/settings/integrations");
  const o2 = page.locator("div.rounded-\\[var\\(--radius-md\\)\\]", { hasText: "OpenAI" }).filter({ has: page.locator('input[name="key"]') }).first();
  await o2.locator('input[name="key"]').fill("sk-test-valid-key-1234"); await submit(o2, /Save & test/);
  ok("valid OpenAI key passes test", /Connection test passed — 2 models/.test(await text()));
  const html = await page.content(); ok("secret never rendered to the page", !html.includes("sk-test-valid-key-1234") && /…<!-- -->1234|…1234/.test(html));
  await go("/admin/settings/integrations");
  await page.selectOption("#dp", "openai");
  for (const r of ["research", "writing", "audit"]) { await page.fill(`input[name="${r}Model"]`, "gpt-test-mini"); await page.selectOption(`select[name="${r}Provider"]`, "openai"); }
  await page.fill("#pr", "gpt-test-mini 0.5 1.5"); await page.fill("#ml", "50");
  await submit(page, /Save settings/); ok("AI settings saved", /AI settings saved/.test(await text()));
  const tav = page.locator("div.rounded-\\[var\\(--radius-md\\)\\]", { hasText: "Tavily" }).filter({ has: page.locator('input[name="key"]') }).first();
  await tav.locator('input[name="key"]').fill("tvly-test-key-12345"); await submit(tav, /Save & test/); ok("Tavily connected", /Connection test passed/.test(await text()));

  // Integrations: Google OAuth
  await go("/admin/settings/integrations");
  await page.getByRole("link", { name: /Connect Google account/ }).click(); await page.waitForLoadState("networkidle");
  ok("Google OAuth round trip connects (state verified)", /Google account connected/.test(await text()), page.url());
  await page.selectOption("#gsc", "sc-domain:cognicsa.com"); await page.selectOption("#ga4", "properties/123456"); await submit(page, /Save properties/);
  await submit(page, /Sync Search Console now/); ok("Search Console sync", /Synced \d+ days, \d+ query\/page rows/.test(await text()), (await text()).match(/Synced[^\n]*/)?.[0]);
  await submit(page, /Sync GA4 now/); ok("GA4 sync", /Synced \d+ days/.test(await text()));
  await go("/admin/seo"); const ov = await text(); ok("overview shows real synced data", /organic clicks/i.test(ov) && /46/.test(ov) && !/Search Console not connected/.test(ov), ov.match(/Organic clicks[^\n]*\n[^\n]*/)?.[0]);

  // Keywords
  await go("/admin/seo/keywords");
  await page.fill("#terms", "python course in bengaluru, python for beginners"); await submit(page, /Save seeds/);
  await submit(page, /Discover related keywords/); ok("keyword discovery via LLM", /Added \d+ keywords/.test(await text()), (await text()).match(/Added[^\n]*/)?.[0]);
  ok("volume/difficulty labelled not available (no provider)", /not available/.test(await text()) && /Search volume and difficulty unavailable/.test(await text()));
  await submit(page, /Plan blog topics from gaps/); ok("topics planned from gaps", /Planned [1-9]\d* topics/.test(await text()), (await text()).match(/Planned[^\n]*/)?.[0]);

  // Content pipeline
  await go("/admin/seo/content");
  let pub = await (await fetch(B + "/blog")).text(); ok("no draft on public blog before action", !/learning path in Bengaluru/.test(pub));
  await submit(page, /^Draft$/); await page.waitForURL(/content\/c/, { timeout: 60000 }).catch(() => {}); await page.waitForLoadState("networkidle");
  ok("AI draft created and opened in editor", /seo\/content\/c/.test(page.url()), page.url());
  pub = await (await fetch(B + "/blog")).text(); ok("draft NOT on the public blog", !/learning path in Bengaluru/.test(pub));
  const aUrl = page.url(); ok("editor shows quality report + sources", /Quality checks/.test(await text()) && /Python docs tutorial/.test(await text()));
  await page.fill("#note", "tweak intro"); await page.fill("#intro", "Python for beginners is easiest when you build small programs from day one. Edited by a human."); await submit(page, /Save revision/);
  ok("save creates a revision", /Saved as a new revision/.test(await text()) && /v2 ·/.test(await text()));
  await submit(page, /Approve & publish/); ok("approve & publish", await page.getByRole("button", { name: /Unpublish/ }).count() === 1);
  const slug = (await page.locator("a:has-text('View live page')").getAttribute("href")).split("/").pop();
  let live, liveHtml; for (let i = 0; i < 15; i++) { await page.waitForTimeout(1000); live = await fetch(B + "/blog/" + slug); liveHtml = await live.text(); if (/Edited by a human/.test(liveHtml)) break; } ok("published article is live on the public site", live.status === 200 && /Edited by a human/.test(liveHtml), "status " + live.status);
  ok("published article has BlogPosting JSON-LD + canonical", /"@type":"BlogPosting"/.test(liveHtml) && new RegExp(`rel="canonical" href="http://localhost:3100/blog/${slug}"`).test(liveHtml));
  pub = await (await fetch(B + "/blog")).text(); ok("article appears in blog index", pub.includes(slug));
  const sm = await (await fetch(B + "/sitemap.xml")).text(); ok("article in sitemap.xml", sm.includes(`/blog/${slug}`));
  await submit(page, /Unpublish/); let goneHtml = ""; for (let i = 0; i < 10; i++) { await page.waitForTimeout(800); goneHtml = await (await fetch(B + "/blog/" + slug)).text(); if (/This page doesn&#x27;t exist|This page doesn't exist/.test(goneHtml)) break; } ok("unpublish removes it from the site", /This page doesn&#x27;t exist|This page doesn't exist/.test(goneHtml));
  await page.goto(aUrl, { waitUntil: "networkidle" }); await submit(page, /^Publish$|Approve & publish|Submit for review/);

  // Links
  await go("/admin/seo/links"); await submit(page, /Find new suggestions/); ok("link suggestions generated", /new suggestions|Pending \(\d+\)/.test(await text()));
  const pendingCount = Number((await text()).match(/Pending \((\d+)\)/)?.[1] ?? 0); ok("link suggestions exist", pendingCount > 0, String(pendingCount));
  if (pendingCount) { await submit(page, "Approve"); ok("approve link", /Live links \(1\)/.test(await text())); }

  // Audit
  await go("/admin/seo/audit"); await submit(page, /Run crawl now/); await page.waitForTimeout(500); await go("/admin/seo/audit");
  ok("site crawl completes with pages + issues table", /Last crawl/.test(await text()) && /Issues \(\d+\)/.test(await text()), (await text()).match(/Last crawl[^\n]*/)?.[0]);
  console.log("PROPOSALS:", (await text()).match(/Proposed fixes[\s\S]{0,700}/)?.[0].replace(/\n/g, " | "));

  // Optimizer
  await go("/admin/seo/optimizer?url=" + encodeURIComponent("http://localhost:3100/academy/programmes/software-development-training"));
  await page.waitForLoadState("networkidle");
  ok("optimizer analyses a website URL and proposes edits", /On-page findings/.test(await text()) && await page.locator("#p-title").count() === 1);
  await page.fill("#p-title", "Software Development Training in Bengaluru | Cognicsa (edited)"); await submit(page, /Save as proposal`?/.source ? /Save as proposal/ : null);
  ok("proposal saved", /proposal\(s\) saved/.test(await text()));
  const before = await (await fetch(B + "/academy/programmes/software-development-training")).text();
  await submit(page, /Approve & apply/);
  await submit(page, /Approve & apply/);
  await page.waitForTimeout(500); let after = ""; for (let i = 0; i < 10; i++) { await page.waitForTimeout(800); after = await (await fetch(B + "/academy/programmes/software-development-training")).text(); if (/\(edited\)/.test(after)) break; }
  ok("approved edit changes the live page <title>", /Software Development Training in Bengaluru \| Cognicsa \(edited\)/.test((after.match(/<title>[^<]*/) || [""])[0]) && !/\(edited\)/.test(before), (after.match(/<title>[^<]*/) || [""])[0]);
  const bad = await go("/admin/seo/optimizer?url=" + encodeURIComponent("https://example.com/")); ok("optimizer refuses URLs of other sites", /Only pages on/.test(await text()));

  // Automation + cron
  await go("/admin/seo/automations");
  await page.locator("form", { has: page.locator('input[value="failed_jobs_check"]') }).filter({ hasText: "Run now" }).first().getByRole("button", { name: "Run now" }).click(); await page.waitForResponse((r) => r.request().method() === "POST"); await page.waitForTimeout(2500);
  ok("run workflow now → job history with log", /Finished — see the log/.test(await text()) || /succeeded/.test(await text()));
  const cron0 = await fetch(B + "/api/cron/tick"); ok("cron rejects missing secret", cron0.status === 401);
  const cron = await fetch(B + "/api/cron/tick", { headers: { Authorization: "Bearer cron-secret-1234567890" } }); ok("cron accepts secret", cron.status === 200, await cron.text());

  // Reports
  await go("/admin/seo/reports"); await submit(page, /Generate/); ok("report generated", /Report generated/.test(await text()));
  await go("/admin/seo/reports");
  const href = (f) => page.getByRole("link", { name: f }).first().getAttribute("href");
  const cookies = await ctx.cookies(); const ck = cookies.map((c) => `${c.name}=${c.value}`).join("; ");
  const pdf = await fetch("http://localhost:3100" + await href("PDF"), { headers: { cookie: ck } }); const pb = Buffer.from(await pdf.arrayBuffer()); ok("PDF report downloads", pdf.status === 200 && pb.subarray(0, 4).toString() === "%PDF", `${pb.length} bytes`);
  const csv = await fetch("http://localhost:3100" + await href("CSV"), { headers: { cookie: ck } }); const ct = await csv.text(); ok("CSV report downloads with real data + not-available labels", csv.status === 200 && /Cognicsa SEO report/.test(ct) && /not available/.test(ct));
  const anon = await fetch("http://localhost:3100" + await href("PDF")); ok("report download requires login", anon.status === 403);

  // Users & roles
  await go("/admin/users");
  await page.fill("#n", "Ed Itor"); await page.fill("#e", "editor@example.com"); await page.selectOption("#r", "EDITOR"); await page.fill("#p", "editor-password-123"); await submit(page, /^Add$/);
  ok("create Editor", /User created/.test(await text()));
  await submit(page, /Sign out/);
  await page.fill("#email", "editor@example.com"); await page.fill("#password", "editor-password-123"); await submit(page, /Sign in/); await page.waitForURL(/admin\/dashboard/).catch(() => {});
  const nav = await page.locator("nav[aria-label='Admin']").innerText().catch(() => ""); ok("Editor nav hides admin-only sections", /Content/.test(nav) && !/Users/.test(nav) && !/AI control centre/.test(nav) && !/Keywords/.test(nav), nav.replace(/\n/g, ","));
  for (const p of ["/admin/users", "/admin/settings/environment", "/admin/seo/keywords"]) { await page.goto(B + p, { waitUntil: "networkidle" }); const t = await text(); ok(`Editor blocked from ${p}`, /does not have access/.test(t));}
  await page.goto(B + "/admin/seo/content", { waitUntil: "networkidle" });
  ok("Editor can open content", /Articles/.test(await text()));
  // Encryption at rest
  console.log("CONSOLE ERRORS:", errors.slice(0, 8));
  await br.close();
  const f = results.filter((r) => r[0] === "FAIL"); console.log(`\n${results.length - f.length}/${results.length} passed`); process.exit(f.length ? 1 : 0);
})().catch((e) => { console.error("CRASH", e); process.exit(2); });
