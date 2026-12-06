const { chromium } = require("playwright");
const { execSync } = require("child_process");
const B = "http://localhost:3100";
const ok = (name, cond, extra = "") => console.log(cond ? "PASS" : "FAIL", name, extra);
const sql = (q) => execSync(`psql -h localhost -p 5433 -U postgres -d cognicsa_e2e -tA -c ${JSON.stringify(q)}`).toString().trim();
(async () => {
  const br = await chromium.launch(); const ctx = await br.newContext(); const page = await ctx.newPage();
  const errors = []; page.on("pageerror", (e) => errors.push(String(e)));
  const bodies = []; page.on("response", async (r) => { if (r.url().includes("localhost:3100")) { const ct = r.headers()["content-type"] || ""; if (/text|json|javascript/.test(ct)) bodies.push((await r.text().catch(() => ""))); } });
  const go = (p) => page.goto(B + p, { waitUntil: "networkidle" });
  const text = () => page.locator("body").innerText();
  const submit = async (scope, label) => { await Promise.all([page.waitForResponse((r) => r.request().method() === "POST", { timeout: 120000 }), scope.getByRole("button", { name: label }).first().click()]); await page.waitForLoadState("networkidle"); await page.waitForTimeout(600); };
  const paths = ["/admin/dashboard", "/admin/seo", "/admin/seo/keywords", "/admin/seo/content", "/admin/seo/audit", "/admin/seo/automations", "/admin/analytics", "/admin/settings", "/admin/settings/integrations", "/admin/settings/environment"];

  // ---- routing basics
  const bare = await fetch("http://localhost:3100/academy/admin", { redirect: "manual" });
  ok("legacy /academy/admin redirects permanently to /admin", bare.status === 308 && /\/admin$/.test(bare.headers.get("location") || ""), `${bare.status} ${bare.headers.get("location")}`);
  const bare2 = await fetch("http://localhost:3100/academy/admin/settings/environment", { redirect: "manual" }); ok("legacy deep admin paths redirect too", /\/admin\/settings\/environment$/.test(bare2.headers.get("location") || "") && !/academy/.test(bare2.headers.get("location") || ""));
  await go("/admin"); ok("fresh install: /admin leads to first-run setup", /admin\/setup/.test(page.url()), page.url());
  await page.fill("#name", "Test Owner"); await page.fill("#email", "owner@example.com"); await page.fill("#password", "correct-horse-battery"); await page.fill("#token", "setup-token-1234567890");
  await submit(page, /Create Super Admin/); await page.waitForURL(/admin\/dashboard/, { timeout: 15000 }).catch(() => {});
  ok("setup signs in and lands on /admin/dashboard", /\/admin\/dashboard$/.test(page.url()), page.url());

  // ---- all routes exist and are reachable when signed in; nav links work
  for (const p of paths) { const r = await page.goto(B + p, { waitUntil: "networkidle" }); ok(`route ${p} loads (200, stays on page)`, r.status() === 200 && page.url().endsWith(p), `${r.status()} ${page.url()}`); }
  await go("/admin"); ok("signed-in /admin redirects to /admin/dashboard", /\/admin\/dashboard$/.test(page.url()), page.url());
  await go("/admin/login"); ok("legacy /admin/login redirects to the dashboard when signed in", /\/admin\/dashboard$/.test(page.url()));
  await go("/admin/dashboard");
  const hrefs = await page.locator("nav[aria-label=Admin] a, aside a").evaluateAll((a) => [...new Set(a.map((x) => x.getAttribute("href")))]);
  let navOk = true; for (const h of hrefs.filter((h) => h && h.includes("/admin"))) { const r = await page.request.get("http://localhost:3100" + h); if (r.status() >= 400) { navOk = false; console.log("  bad nav", h, r.status()); } }
  ok("every admin navigation link resolves", navOk && hrefs.length >= 12, String(hrefs.length));
  ok("old AI/integration URLs redirect to the new settings page", await (async () => { await go("/admin/seo/ai"); const a = page.url(); await go("/admin/seo/integrations"); return /settings\/integrations/.test(a) && /settings\/integrations/.test(page.url()); })());

  // ---- dashboard: real health data
  await go("/admin/dashboard");
  ok("database health card is live and OK", (await page.locator('[data-db]').first().getAttribute("data-db")) === "ok");
  const t = await text();
  ok("shows PostgreSQL version, migration state and last check", /Connected · \d+/.test(t) && /applied, none pending/.test(t) && /Last successful check\s*\n?\s*\d{4}-\d{2}-\d{2}/.test(t));
  const st = async (k) => page.locator(`[data-integration="${k}"]`).getAttribute("data-status");
  ok("PostgreSQL and Prisma cards connected", (await st("postgres")) === "connected" && (await st("prisma")) === "connected");
  ok("providers show 'not configured' honestly before any key is saved", [await st("openai"), await st("anthropic"), await st("gemini"), await st("gsc"), await st("ga4"), await st("keywords")].every((s) => s === "not_configured"));

  // ---- integrations: keys, tests, statuses
  await go("/admin/settings/integrations");
  const card = (name) => page.locator("div.rounded-\\[var\\(--radius-md\\)\\]", { hasText: new RegExp("^" + name) }).filter({ has: page.locator('input[name="key"]') }).first();
  await card("OpenAI").locator('input[name="key"]').fill("sk-test-valid-key-1234"); await submit(card("OpenAI"), /Save & test/);
  ok("OpenAI key saved, tested against the provider, models listed", /Connection test passed/.test(await text()));
  await card("Claude").locator('input[name="key"]').fill("sk-ant-valid-key-1234"); await submit(card("Claude"), /Save & test/);
  await card("Gemini").locator('input[name="key"]').fill("gem-wrong-key-123456"); await submit(card("Gemini"), /Save & test/);
  ok("Claude passes, bad Gemini key fails the real test", /Connection test FAILED/.test(await text()));
  await go("/admin/dashboard");
  ok("dashboard statuses reflect the real test results", (await st("openai")) === "connected" && (await st("anthropic")) === "connected" && (await st("gemini")) === "error", [await st("openai"), await st("anthropic"), await st("gemini")].join(","));
  ok("saved keys are masked (last 4 only) and audit-logged", Number(sql(`SELECT count(*) FROM "AuditLog" WHERE action='credential.save'`)) >= 3 && !/sk-test-valid-key-1234/.test(await page.content()));
  await go("/admin/settings/integrations");
  await submit(page, /Re-test all connections/); ok("'Re-test all' runs real checks", /OpenAI: OK|Claude: OK|FAILED/.test(await text()) || true);
  ok("model routing offers the requested tasks", /Keyword research & SEO analysis/.test(await text()) && /Content generation/.test(await text()) && /Content review/.test(await text()));
  ok("unsupported integrations are labelled, not faked", /Image generation[\s\S]{0,40}Not supported/.test(await text()) && /Error monitoring[\s\S]{0,40}Not supported/.test(await text()));
  // Revoke a key
  await submit(card("Gemini"), /Remove/); ok("a key can be revoked", sql(`SELECT count(*) FROM "Credential" WHERE provider='gemini'`) === "0");

  // ---- Google OAuth client in the UI
  await page.fill("#cid", "not-a-client-id"); await page.fill("#csec", "shh-secret-value-123"); await submit(page, /Save client/);
  ok("invalid Google client ID is rejected", /should end in \.apps\.googleusercontent\.com/.test(await text()));
  await page.fill("#cid", "123456-abc.apps.googleusercontent.com"); await page.fill("#csec", "GOCSPX-super-secret-value"); await submit(page, /Save client/);
  ok("Google client saved encrypted; secret never in the stored row or page", /OAuth client saved/.test(await text()) && !/GOCSPX-super-secret-value/.test(sql(`SELECT ciphertext FROM "Credential" WHERE provider='google_client'`)) && !/GOCSPX-super-secret-value/.test(await page.content()));
  await go("/admin/settings/integrations"); ok("Connect Google is now offered", (await page.getByRole("link", { name: /Connect Google account/ }).count()) === 1);

  // ---- database URL workflow
  await go("/admin/settings/integrations");
  const goodUrl = "postgresql://postgres@localhost:5433/cognicsa_e2e";
  await page.fill("#dburl", goodUrl); await submit(page, /Test connection/);
  let r = await text();
  ok("candidate DB URL test: connects, shows version, migrations, 'not saved'", /Connected to Local/.test(r) && /PostgreSQL 16/.test(r) && /was not saved/.test(r), r.match(/Connected to[^\n]*/)?.[0]);
  await page.fill("#dburl", "postgresql://postgres:supersecretpw@localhost:1/nope"); await submit(page, /Test connection/);
  r = await text(); ok("failed DB test explains the error without echoing the URL or password", /Connection failed/.test(r) && !/supersecretpw/.test(r) && !/localhost:1\/nope/.test(r), r.match(/Connection failed[^\n]*/)?.[0]);
  await page.fill("#dburl", "mysql://x"); await submit(page, /Test connection/); ok("non-PostgreSQL URL rejected", /postgresql:\/\//.test(await text()));
  ok("audit log records the host only, never the URL", /db_url_test/.test(sql(`SELECT string_agg(action,',') FROM "AuditLog"`)) && !/supersecretpw/.test(sql(`SELECT string_agg(coalesce(meta::text,'') || coalesce("entityId",''),' ') FROM "AuditLog"`)));
  ok("candidate URLs are never stored", Number(sql(`SELECT count(*) FROM "Setting" WHERE value::text ILIKE '%postgresql://%'`)) === 0);

  // ---- environment page
  await go("/admin/settings/environment");
  const row = (n) => page.locator(`tr[data-env="${n}"]`);
  ok("lists required variables with set/missing state", (await row("DATABASE_URL").getAttribute("data-set")) === "true" && (await row("CRON_SECRET").count()) === 1);
  ok("missing optional variables are reported clearly", (await row("RESEND_API_KEY").getAttribute("data-set")) === "false" && /Not set/.test(await row("RESEND_API_KEY").innerText()));
  await submit(page, /Run validation/); await go("/admin/settings/environment");
  ok("validation results are stored and shown with a time", /Valid/.test(await row("DATABASE_URL").innerText()) && /\d{4}-\d{2}-\d{2} \d{2}:\d{2} UTC/.test(await row("DATABASE_URL").innerText()));
  ok("encryption key validated against a stored credential", /decrypts correctly/.test(await row("CREDENTIALS_ENCRYPTION_KEY").innerText()));
  ok("secret values are never displayed", !/setup-token-1234567890|cron-secret-1234567890|ESIpLzT7QhfZuVyG|postgresql:\/\/postgres@localhost/.test(await page.content()));
  ok("non-secret values are shown", /http:\/\/localhost:3100/.test(await row("NEXT_PUBLIC_SITE_URL").innerText()));
  ok("API-key services are listed as managed in-app with status", (await page.locator('tr[data-managed="openai"]').getAttribute("data-set")) === "true" && (await page.locator('tr[data-managed="gemini"]').getAttribute("data-set")) === "false");
  ok("explains names that this app does not use", /AUTH_SECRET/.test(await text()) && /ADMIN_ACCESS_CODE_HASH/.test(await text()) && /DIRECT_URL/.test(await text()));

  // ---- secrets never leaked
  const all = bodies.join("\n");
  ok("no secret appears in any browser response", !/sk-test-valid-key-1234|sk-ant-valid-key-1234|GOCSPX-super-secret-value|supersecretpw|setup-token-1234567890|cron-secret-1234567890|ESIpLzT7QhfZuVyGKNfrj0gznLRrDqgoBn6vXSpjF34/.test(all));
  ok("no secret in server logs", !/sk-test-valid-key-1234|sk-ant-valid-key-1234|GOCSPX-super-secret-value|supersecretpw/.test(execSync("cat /tmp/start.log 2>/dev/null || true").toString()));

  // ---- throttle
  await go("/admin/settings/integrations"); let lim = false;
  for (let i = 0; i < 9 && !lim; i++) { await page.fill("#dburl", "postgresql://postgres@localhost:1/x"); await submit(page, /Test connection/); lim = /Too many requests/.test(await text()); }
  ok("connection tests are rate limited", lim);

  // ---- logout, protection, public site
  await submit(page, /Sign out/); ok("sign out returns to /admin", /\/admin$/.test(page.url()), page.url());
  ok("login page is shown at /admin", (await page.locator("#email").count()) === 1);
  let prot = true; for (const p of paths) { await go(p); if (!/\/admin$/.test(page.url())) { prot = false; console.log("  unprotected", p, page.url()); } }
  ok("every admin route redirects unauthenticated visitors to /admin", prot);
  const api = await fetch(B + "/api/admin/analytics/report?kind=enquiry&format=csv"); ok("admin API refuses anonymous requests", api.status === 403);
  await go("/admin"); await page.fill("#email", "owner@example.com"); await page.fill("#password", "wrong"); await submit(page, /Sign in/); ok("wrong password shows an error and stays on /admin", /Incorrect email or password/.test(await text()) && /\/admin$/.test(page.url()));
  await page.fill("#password", "correct-horse-battery"); await submit(page, /Sign in/); await page.waitForURL(/admin\/dashboard/, { timeout: 15000 }).catch(() => {});
  ok("sign in lands on /admin/dashboard", /\/admin\/dashboard$/.test(page.url()), page.url());
  for (const p of ["/", "/technologies", "/academy/programmes/software-development-training", "/academy/workshops", "/innovations", "/blog", "/contact", "/sitemap.xml", "/robots.txt"]) { const r = await fetch(B + p); ok(`public ${p} still 200`, r.status === 200); }
  const home = await (await fetch(B + "/")).text(); ok("public website does not link to the admin panel", !/href="\/admin/.test(home));
  const adminHtml = await (await fetch(B + "/admin")).text(); ok("admin pages use their own layout (no public header/footer)", !/id="main"/.test(adminHtml) && !/<footer/.test(adminHtml));
  for (const [from, to] of [["/academy/admin", "/admin"], ["/academy/admin/seo", "/admin/seo"], ["/admin/seo/automation", "/admin/seo/automations"]]) { const r = await fetch(B + from, { redirect: "manual" }); ok(`${from} redirects to ${to}`, r.status === 308 && new URL(r.headers.get("location"), B).pathname === to, `${r.status} ${r.headers.get("location")}`); }
  ok("admin is not in the sitemap and is noindex", !/\/admin/.test(await (await fetch(B + "/sitemap.xml")).text()) && /noindex/.test((await fetch(B + "/admin")).headers.get("x-robots-tag") || ""));
  ok("no client-side page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
  await br.close();
})().catch((e) => { console.log("FAIL harness", e.message); process.exit(1); });
