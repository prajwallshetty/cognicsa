// Admin panel performance harness. Measures the PRODUCTION build (next start) against a realistically sized database.
// Usage: PERF_LABEL=before node tests/perf/perf.js   → tests/perf/results-before.json
const { chromium } = require("playwright");
const { execSync } = require("child_process");
const fs = require("fs");
const B = "http://localhost:3100";
const LABEL = process.env.PERF_LABEL || "run";
const sql = (q) => execSync(`psql -h localhost -p 5433 -U postgres -d cognicsa_perf -tA -c ${JSON.stringify(q)}`).toString().trim();
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const p95 = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.ceil(s.length * 0.95) - 1)]; };
const r1 = (n) => Math.round(n * 10) / 10;
const out = { label: LABEL, at: new Date().toISOString(), env: { node: process.version, cpus: require("os").cpus().length, note: "Local container, production build, Postgres on the same host: network latency is ~0, so these figures isolate server and rendering cost." }, data: {}, login: null, pages: {}, nav: [], crud: {}, db: {}, bundles: {} };

const PAGES = [
  ["Overview", "/admin/dashboard"], ["SEO overview", "/admin/seo"], ["Keywords", "/admin/seo/keywords"], ["Keywords: search", "/admin/seo/keywords?q=python+course&status=NEW"], ["Content", "/admin/seo/content"],
  ["Technical audit", "/admin/seo/audit"], ["Reports", "/admin/seo/reports"], ["Analytics", "/admin/analytics"], ["Growth", "/admin/seo/growth"], ["Automation", "/admin/seo/automations"],
  ["Activity", "/admin/seo/activity"], ["Internal links", "/admin/seo/links"], ["AI usage", "/admin/seo/ai-usage"], ["Agents", "/admin/seo/agents"], ["Integration audit", "/admin/seo/integration-audit"],
  ["Search Console", "/admin/seo/search-console"], ["Settings", "/admin/settings"], ["Users", "/admin/users"], ["Admin performance", "/admin/seo/admin-performance"],
];

(async () => {
  for (const t of ["Keyword", "GscRow", "Job", "AiUsage", "AuditLog", "Article", "AuditIssue", "ContentPlan", "LinkSuggestion", "Report"]) out.data[t] = +sql(`SELECT count(*) FROM "${t}"`);
  const br = await chromium.launch(); const ctx = await br.newContext(); const page = await ctx.newPage();

  // ---- login
  await page.goto(B + "/admin", { waitUntil: "load" });
  await page.fill("#passkey", "246810");
  const t0 = Date.now();
  await Promise.all([page.waitForURL(/admin\/dashboard/, { timeout: 60000 }), page.getByRole("button", { name: /Sign in/ }).click()]);
  await page.waitForLoadState("load");
  out.login = Date.now() - t0;
  console.log("login ms", out.login);
  const cookie = (await ctx.cookies()).map((c) => `${c.name}=${c.value}`).join("; ");

  // ---- server response times (fresh requests; the HTML includes the streamed RSC payload)
  const before = {};
  for (const r of sql(`SELECT relname||'|'||seq_scan||'|'||seq_tup_read FROM pg_stat_user_tables`).split("\n")) { const [n, s, t] = r.split("|"); before[n] = [+s, +t]; }
  for (const [name, path] of PAGES) {
    const times = [], ttfb = [];
    let size = 0, status = 0;
    for (let i = 0; i < 7; i++) {
      const s = performance.now();
      const res = await fetch(B + path, { headers: { cookie }, redirect: "manual" });
      ttfb.push(performance.now() - s);
      const body = await res.text();
      times.push(performance.now() - s); size = body.length; status = res.status;
    }
    out.pages[name] = { path, status, htmlKB: r1(size / 1024), cold: r1(times[0]), median: r1(median(times.slice(1))), p95: r1(p95(times.slice(1))), ttfbMedian: r1(median(ttfb.slice(1))) };
    console.log(name.padEnd(20), "cold", out.pages[name].cold, "median", out.pages[name].median, "ttfb", out.pages[name].ttfbMedian, "kb", out.pages[name].htmlKB);
  }
  const after = {};
  for (const r of sql(`SELECT relname||'|'||seq_scan||'|'||seq_tup_read FROM pg_stat_user_tables`).split("\n")) { const [n, s, t] = r.split("|"); after[n] = [+s, +t]; }
  out.db.seqScans = Object.fromEntries(Object.keys(after).map((n) => [n, { scans: after[n][0] - (before[n]?.[0] ?? 0), rowsRead: after[n][1] - (before[n]?.[1] ?? 0) }]).filter(([, v]) => v.scans > 0).sort((a, b) => b[1].rowsRead - a[1].rowsRead).slice(0, 10));

  // ---- browser metrics per page: FCP, LCP, load, JS transferred
  for (const [name, path] of PAGES.filter((p) => ["Overview", "SEO overview", "Keywords", "Content", "Technical audit", "Analytics", "Reports"].includes(p[0]))) {
    const pg = await ctx.newPage(); let js = 0; const jsFiles = new Set();
    pg.on("response", async (r) => { const u = r.url(); if (/\.js(\?|$)/.test(u) && !jsFiles.has(u)) { jsFiles.add(u); try { js += (await r.body()).length; } catch {} } });
    await pg.addInitScript(() => { window.__m = { lcp: 0 }; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__m.lcp = e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true }); });
    const s = Date.now();
    await pg.goto(B + path, { waitUntil: "load" });
    const wall = Date.now() - s;
    await pg.waitForTimeout(400);
    const m = await pg.evaluate(() => { const n = performance.getEntriesByType("navigation")[0]; const fcp = performance.getEntriesByName("first-contentful-paint")[0]; return { ttfb: n.responseStart, dcl: n.domContentLoadedEventEnd, load: n.loadEventEnd, fcp: fcp ? fcp.startTime : null, lcp: window.__m.lcp, rows: document.querySelectorAll("tr").length, dom: document.getElementsByTagName("*").length }; });
    out.pages[name].browser = { wall, ...Object.fromEntries(Object.entries(m).map(([k, v]) => [k, typeof v === "number" ? r1(v) : v])), jsKB: Math.round(js / 1024), jsFiles: jsFiles.size };
    console.log(name.padEnd(20), "FCP", out.pages[name].browser.fcp, "LCP", out.pages[name].browser.lcp, "load", out.pages[name].browser.load, "jsKB", out.pages[name].browser.jsKB, "rows", m.rows, "dom", m.dom);
    await pg.close();
  }

  // ---- client-side navigation between modules (click in the sidebar; measure until the new page's heading is shown)
  await page.goto(B + "/admin/dashboard", { waitUntil: "load" });
  await page.waitForTimeout(800);
  for (const [label, href, h1] of [["SEO overview", "/admin/seo", /SEO overview/], ["Keywords", "/admin/seo/keywords", /Keyword/i], ["Site audit", "/admin/seo/audit", /audit/i], ["Reports", "/admin/seo/reports", /Reports/], ["Automation", "/admin/seo/automations", /Automation/i], ["Dashboard", "/admin/dashboard", /./]]) {
    const link = page.locator(`aside a[href="${href}"]`).first();
    const s = performance.now();
    await link.click();
    await page.waitForURL(new RegExp(href.replace(/\//g, "\\/") + "$"), { timeout: 60000 });
    await page.waitForFunction((src) => { const h = document.querySelector("main h1"); return h && new RegExp(src, "i").test(h.textContent || ""); }, h1.source, { timeout: 60000 }).catch(() => {});
    out.nav.push({ to: label, ms: r1(performance.now() - s) });
    console.log("nav →", label.padEnd(14), r1(performance.now() - s), "ms");
  }

  // ---- CRUD / interactions (server actions)
  await page.goto(B + "/admin/seo/keywords", { waitUntil: "load" });
  await page.fill("#terms", "perf probe keyword alpha, perf probe keyword beta");
  let s = performance.now();
  await page.getByRole("button", { name: /Save seeds/ }).click();
  await page.getByText(/seed keyword\(s\) saved/).first().waitFor({ timeout: 60000 }); out.crud.addKeywords_toConfirmation = r1(performance.now() - s); // what the admin sees: click -> confirmation message
  await page.waitForLoadState("networkidle"); out.crud.addKeywords_toSettled = r1(performance.now() - s); // includes Playwright's >=500 ms network-idle wait
  await page.goto(B + "/admin/seo/keywords?q=perf%20probe%20keyword%20alpha", { waitUntil: "load" });
  const row = page.locator("tbody tr", { hasText: "perf probe keyword alpha" }).first();
  if (await row.count()) { s = performance.now(); await row.getByRole("button", { name: /^Set$/ }).click(); await row.locator("[aria-live]").filter({ hasText: /\S/ }).first().waitFor({ timeout: 60000 }); out.crud.setKeywordStatus_toConfirmation = r1(performance.now() - s); }
  // AI-backed button: must return immediately (the job runs in the background)
  await page.goto(B + "/admin/seo/keywords", { waitUntil: "load" });
  s = performance.now(); await page.getByRole("button", { name: /Discover related keywords/ }).click();
  await page.getByText(/Started in the background|Already (running|queued)|No .* connected|not configured/i).first().waitFor({ timeout: 60000 }).catch(() => {}); out.crud.discoverButton_toResponse = r1(performance.now() - s);
  console.log("crud", JSON.stringify(out.crud));

  // ---- database: representative queries timed inside Postgres (EXPLAIN ANALYZE)
  const ex = (name, q) => { const t = sql(`EXPLAIN (ANALYZE, FORMAT JSON) ${q}`); const j = JSON.parse(t)[0]; const node = JSON.stringify(j.Plan); out.db[name] = { executionMs: r1(j["Execution Time"]), planningMs: r1(j["Planning Time"]), seqScan: /"Node Type":"Seq Scan"/.test(node.replace(/": "/g, '":"')) || /Seq Scan/.test(node) }; };
  ex("keywords_list_300", `SELECT * FROM "Keyword" WHERE status <> 'ARCHIVED' ORDER BY score DESC NULLS LAST, "isSeed" DESC, "createdAt" DESC LIMIT 300`);
  ex("keywords_search", `SELECT id FROM "Keyword" WHERE status = 'NEW' AND term ILIKE '%python course%' ORDER BY score DESC NULLS LAST LIMIT 50`);
  ex("keywords_count_status", `SELECT status, count(*) FROM "Keyword" GROUP BY status`);
  ex("gsc_top_queries_28d", `SELECT query, sum(clicks), sum(impressions), avg(position) FROM "GscRow" WHERE date >= current_date - 28 GROUP BY query ORDER BY sum(clicks) DESC LIMIT 10`);
  ex("aiusage_month_rows", `SELECT * FROM "AiUsage" WHERE "createdAt" >= date_trunc('month', now())`);
  ex("jobs_recent", `SELECT * FROM "Job" ORDER BY "createdAt" DESC LIMIT 100`);
  ex("jobs_last_by_type", `SELECT * FROM "Job" WHERE type = 'site_crawl' ORDER BY "createdAt" DESC LIMIT 1`);
  ex("auditlog_recent", `SELECT * FROM "AuditLog" ORDER BY "createdAt" DESC LIMIT 100`);
  ex("articles_list", `SELECT * FROM "Article" ORDER BY "updatedAt" DESC LIMIT 100`);
  ex("articles_status_count", `SELECT count(*) FROM "Article" WHERE status = 'IN_REVIEW' AND source = 'AI'`);
  ex("audit_issues_by_severity", `SELECT severity, count(*) FROM "AuditIssue" WHERE "runId" = 'run1' GROUP BY severity`);
  ex("reports_list", `SELECT * FROM "Report" ORDER BY "createdAt" DESC LIMIT 50`);
  ex("plans_planned", `SELECT * FROM "ContentPlan" WHERE status = 'PLANNED' ORDER BY "createdAt" DESC LIMIT 50`);
  ex("links_pending", `SELECT count(*) FROM "LinkSuggestion" WHERE status = 'PENDING'`);

  // ---- bundles
  try {
    const chunks = execSync(`find .next/static/chunks -name '*.js' -printf '%s %p\\n'`, { cwd: __dirname + "/../.." }).toString().trim().split("\n").map((l) => { const [sz, ...p] = l.split(" "); return [+sz, p.join(" ")]; });
    out.bundles = { totalJsKB: Math.round(chunks.reduce((a, c) => a + c[0], 0) / 1024), chunkCount: chunks.length, largest: chunks.sort((a, b) => b[0] - a[0]).slice(0, 5).map(([sz, p]) => `${Math.round(sz / 1024)} KB ${p.split("/").pop()}`) };
  } catch {}

  await br.close();
  fs.writeFileSync(__dirname + `/results-${LABEL}.json`, JSON.stringify(out, null, 2));
  console.log("wrote", `results-${LABEL}.json`);
})().catch((e) => { console.error("FATAL", e); process.exit(2); });
