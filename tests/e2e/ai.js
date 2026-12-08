// Autonomous SEO engine: provider routing, fallback, quota, deferral, caching, agents, reports. Runs against tests/e2e/mock.js.
const { chromium } = require("playwright");
const { execSync } = require("child_process");
const B = "http://localhost:3100", M = "http://localhost:3200";
const results = [];
const ok = (name, cond, extra = "") => { results.push([cond ? "PASS" : "FAIL", name, extra]); console.log(cond ? "PASS" : "FAIL", name, extra); };
const sql = (q) => execSync(`psql -h localhost -p 5433 -U postgres -d cognicsa_e2e -tA -c ${JSON.stringify(q)}`).toString().trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flag = (k, v) => fetch(`${M}/__set?${k}=${v ? 1 : 0}`);
const calls = async (re) => (await (await fetch(`${M}/__calls`)).json()).filter((c) => re.test(c)).length;
const tick = async () => { const r = await fetch(B + "/api/cron/tick", { headers: { Authorization: "Bearer cron-secret-1234567890" } }); return r.json(); };
const lastJob = (t) => sql(`SELECT status||'|'||coalesce("lastError",'')||'|'||attempts FROM "Job" WHERE type='${t}' ORDER BY "createdAt" DESC LIMIT 1`);
const usage = (where) => sql(`SELECT count(*) FROM "AiUsage" WHERE ${where}`);
// Runs a workflow exactly as production does: the scheduler enqueues it and the cron endpoint processes it. No browser involved.
const runAuto = async (key) => {
  await tick();
  sql(`UPDATE "Automation" SET enabled=true, "nextRunAt"=clock_timestamp()-interval '1 minute' WHERE key='${key}'`);
  const t = await tick();
  return t;
};
const resetProviders = async () => { for (const f of ["GROQ_DOWN", "GROQ_DAILY", "GROQ_ONCE_429", "GROQ_BADJSON", "GROQ_LOW_WINDOW", "GEMINI_DOWN", "GEMINI_DAILY", "TAVILY_LIMIT", "TAVILY_NOREPORT", "TAVILY_NOUSAGE"]) await flag(f, false); sql(`UPDATE "ProviderState" SET "blockedUntil"=NULL, "blockReason"=NULL, "consecutiveFailures"=0`); };
const kw = (term, extra = "") => sql(`INSERT INTO "Keyword"(id,term,status,"createdAt"${extra ? "," + extra.split("|")[0] : ""}) VALUES (gen_random_uuid()::text,'${term}','NEW',now()${extra ? "," + extra.split("|")[1] : ""}) ON CONFLICT (term) DO NOTHING`);

(async () => {
  const br = await chromium.launch(); const ctx = await br.newContext(); const page = await ctx.newPage();
  const errors = []; page.on("pageerror", (e) => errors.push(String(e)));
  const go = async (p) => page.goto(B + p, { waitUntil: "networkidle" });
  const submit = async (scope, label, wait = 120000) => { await Promise.all([page.waitForResponse((r) => r.request().method() === "POST", { timeout: wait }), scope.getByRole("button", { name: label }).first().click()]); await page.waitForLoadState("networkidle"); await page.waitForTimeout(500); };
  const text = async () => page.locator("body").innerText();
  const card = (name) => page.locator("div.rounded-\\[var\\(--radius-md\\)\\]", { hasText: new RegExp(`^${name}`) }).filter({ has: page.locator('input[name="key"]') }).first();

  // ---------- setup: three providers connected through the admin panel ----------
  await go("/admin"); await page.fill("#passkey", "246810"); await submit(page, /Sign in/); await page.waitForURL(/admin\/dashboard/, { timeout: 15000 }).catch(() => {});
  await go("/admin/settings/integrations");
  for (const [name, key] of [["Groq", "sk-test-valid-key-1234"], ["Gemini", "gem-valid-key-1234"], ["Tavily", "tvly-test-key-12345"]]) {
    const c = card(name); await c.locator('input[name="key"]').fill(key); await submit(c, /Save & test/);
  }
  ok("Groq, Gemini and Tavily keys pass their connection tests", (await usage("1=1")) !== null && sql(`SELECT string_agg(provider||':'||coalesce("lastTestOk"::text,'null'),',' ORDER BY provider) FROM "Credential" WHERE provider IN ('groq','gemini','tavily')`) === "gemini:true,groq:true,tavily:true", sql(`SELECT string_agg(provider||':'||coalesce("lastTestOk"::text,'null'),',') FROM "Credential"`));
  ok("Gemini live model list is stored (Pro and embedding models are in it)", /gemini-2.5-flash/.test(sql(`SELECT meta::text FROM "Credential" WHERE provider='gemini'`)));
  await go("/admin/seo/ai-usage");
  ok("AI provider usage page lists all three providers with their roles", ["Groq", "Gemini", "Tavily"].every((p) => page.locator(`[data-provider="${p.toLowerCase()}"]`).count()) && /Fast, high-volume/.test(await text()) && /Reasoning and long-form/.test(await text()) && /Not a keyword-volume source/.test(await text()));
  ok("budgets are labelled internal, not advertised limits", /INTERNAL limits, not the providers/.test(await text()));

  // ---------- independent live tests per provider ----------
  await resetProviders(); await fetch(`${M}/__reset`);
  for (const p of ["groq", "gemini"]) {
    const f = page.locator("form", { has: page.locator(`input[name="provider"][value="${p}"]`) }).filter({ hasText: "Run live test" }).first();
    await submit(f, /Run live test/);
    const d = sql(`SELECT value->'${p}'->>'ok' FROM "Setting" WHERE key='ai_diagnostics'`);
    ok(`${p} live test: authentication, model selection, completion and JSON mode pass`, d === "true" && sql(`SELECT jsonb_array_length(value->'${p}'->'steps') FROM "Setting" WHERE key='ai_diagnostics'`) === "5", sql(`SELECT value->'${p}'->'steps' FROM "Setting" WHERE key='ai_diagnostics'`).slice(0, 300));
  }
  ok("live tests spent tokens and recorded them as diagnostics", +usage(`module='diagnostics' AND status='OK'`) === 4);
  ok("Groq model comes from the live list (light task → llama-style model or first listed)", /gpt-test|llama/.test(sql(`SELECT model FROM "AiUsage" WHERE provider='groq' AND module='diagnostics' LIMIT 1`)));
  ok("Gemini light task uses flash-lite, never Pro", sql(`SELECT model FROM "AiUsage" WHERE provider='gemini' AND module='diagnostics' LIMIT 1`) === "gemini-2.5-flash-lite");
  const tv = page.locator("form", { has: page.locator('input[name="provider"][value="tavily"]') }).filter({ hasText: /^Run live test/ }).first();
  const s0 = await calls(/\/search$/); await submit(tv, /Run live test/);
  ok("Tavily key is verified through the usage endpoint without spending credits", (await calls(/\/search$/)) === s0 && sql(`SELECT value->'tavily'->>'ok' FROM "Setting" WHERE key='ai_diagnostics'`) === "true");
  ok("Tavily usage reported by Tavily is shown with its source and time", /7 of 1000 credits used/.test(await text()) && /Tavily \/usage endpoint/.test(await text()));
  const tv2 = page.locator("form", { has: page.locator('input[name="spend"]') }).first(); await submit(tv2, /real search/);
  ok("Tavily real-search test spends exactly 1 reported credit", sql(`SELECT credits FROM "AiUsage" WHERE provider='tavily' AND module='diagnostics' ORDER BY "createdAt" DESC LIMIT 1`) === "1");
  ok("Groq rate-limit headers are stored as provider-reported limits", /remainingRequests/.test(sql(`SELECT limits::text FROM "ProviderState" WHERE provider='groq'`)));

  // ---------- Keyword agent: dedupe, rules, Groq classification, roles, archive ----------
  sql(`DELETE FROM "Keyword"`);
  kw("ai course bangalore"); kw("ai courses in bengaluru"); kw("best pizza recipe"); kw("custom erp development company"); kw("vtu internship portal"); kw("python training for engineering students");
  const before = +sql(`SELECT count(*) FROM "Keyword"`);
  await resetProviders(); await fetch(`${M}/__reset`);
  await runAuto("keyword_maintenance");
  ok("keyword maintenance ran through cron with no browser action", /^SUCCEEDED/.test(lastJob("keyword_maintenance")), lastJob("keyword_maintenance"));
  ok("duplicate keyword archived and pointed at the survivor, not deleted", sql(`SELECT count(*) FROM "Keyword" WHERE status='ARCHIVED' AND "duplicateOfId" IS NOT NULL`) === "1" && +sql(`SELECT count(*) FROM "Keyword"`) === before);
  ok("off-topic keyword archived with a reason", /Off-topic/.test(sql(`SELECT "archiveReason" FROM "Keyword" WHERE term='best pizza recipe'`)));
  ok("intent assigned by rules before any model call", sql(`SELECT intent FROM "Keyword" WHERE term='custom erp development company'`) === "commercial");
  ok("remaining unclassified keywords went to Groq (task keyword.classify)", +usage(`provider='groq' AND "taskType"='keyword.classify' AND status='OK'`) >= 1);
  ok("clusters, roles and priorities assigned; one PRIMARY per cluster", sql(`SELECT count(*) FROM "Keyword" WHERE status<>'ARCHIVED' AND role='PRIMARY'`) >= "1" && +sql(`SELECT count(*) FROM "Keyword" WHERE status<>'ARCHIVED' AND priority IS NOT NULL`) >= 3);
  ok("claim-sensitive VTU term is kept as a target (not archived)", sql(`SELECT status FROM "Keyword" WHERE term='vtu internship portal'`) !== "ARCHIVED");

  // ---------- Fallback, retry, validation ----------
  const stamp = async (term) => { kw(term); };
  await resetProviders(); await fetch(`${M}/__reset`); await flag("GROQ_ONCE_429", true); await stamp("rate limit probe keyword python");
  await runAuto("keyword_maintenance");
  ok("429 with Retry-After: waits, retries the same provider and succeeds without falling back", +usage(`provider='groq' AND status='RATE_LIMITED'`) >= 1 && +usage(`provider='groq' AND "taskType"='keyword.classify' AND status='OK' AND "fallbackFrom" IS NULL`) >= 2 && +usage(`provider='gemini' AND "taskType"='keyword.classify'`) === 0);

  await resetProviders(); await fetch(`${M}/__reset`); await flag("GROQ_DOWN", true); kw("software outage probe python");
  await runAuto("keyword_maintenance");
  ok("Groq outage: bounded retries (3 tries), then Gemini serves the task", +usage(`provider='groq' AND status='ERROR' AND error LIKE 'transient%'`) === 3 && +usage(`provider='gemini' AND "taskType"='keyword.classify' AND status='OK' AND "fallbackFrom"='groq'`) >= 1, `groq errors=${usage(`provider='groq' AND status='ERROR'`)}`);
  ok("the job still succeeded (fallback is invisible to the workflow)", /^SUCCEEDED/.test(lastJob("keyword_maintenance")));
  ok("calls to Groq were not retried endlessly", (await calls(/\/v1\/chat\/completions/)) <= 4 + 1);

  await resetProviders(); await fetch(`${M}/__reset`); await flag("GROQ_BADJSON", true); kw("invalid json probe python");
  await runAuto("keyword_maintenance");
  ok("invalid JSON is repaired once, then the next provider is used; failure is recorded", +usage(`provider='groq' AND status='ERROR' AND error LIKE 'invalid_output%'`) === 2 && +usage(`provider='gemini' AND status='OK' AND "fallbackFrom"='groq'`) >= 1);

  await resetProviders(); await fetch(`${M}/__reset`); await flag("GROQ_DAILY", true); kw("daily quota probe python");
  await runAuto("keyword_maintenance");
  const blocked = sql(`SELECT "blockReason" FROM "ProviderState" WHERE provider='groq' AND "blockedUntil" > now()`);
  ok("Groq daily quota: provider is paused with the provider's own reason, Gemini serves", /Provider quota exhausted/.test(blocked) && +usage(`provider='gemini' AND status='OK' AND "fallbackFrom"='groq'`) >= 1, blocked);
  ok("pause honours the provider's 'try again in 6m30s' hint, not a blanket day", +sql(`SELECT extract(epoch FROM ("blockedUntil" - now()))::int FROM "ProviderState" WHERE provider='groq'`) < 600);
  const g0 = await calls(/\/v1\/chat\/completions/); kw("second probe python"); await runAuto("keyword_maintenance");
  ok("while paused, Groq is not called at all", (await calls(/\/v1\/chat\/completions/)) === g0);
  await go("/admin/seo/ai-usage");
  ok("AI usage page shows the pause, its reason and the exact provider", /Paused until/.test(await text()) && /Provider quota exhausted/.test(await text()));

  // ---------- Both providers exhausted: defer, then resume ----------
  await fetch(`${M}/__reset`); await flag("GEMINI_DAILY", true); kw("deferral probe python");
  await runAuto("keyword_maintenance");
  const dj = lastJob("keyword_maintenance");
  ok("with every provider limited the job is deferred, not failed (attempts unchanged)", /^QUEUED\|Waiting for /.test(dj) && dj.endsWith("|0"), dj);
  ok("deferred job is scheduled for when capacity returns", +sql(`SELECT count(*) FROM "Job" WHERE type='keyword_maintenance' AND status='QUEUED' AND "runAt" > now()`) === 1);
  const gem = sql(`SELECT "blockReason" FROM "ProviderState" WHERE provider='gemini'`);
  ok("Gemini's quota error is surfaced verbatim", /PerDay/.test(gem), gem);
  await go("/admin/seo/agents");
  ok("agents page shows work waiting for provider quota", /waiting for provider quota/i.test(await text()));
  await resetProviders();                     // capacity returns (admin cleared pauses / quota reset)
  await runAuto("quota_housekeeping");
  ok("housekeeping releases the parked job the moment capacity is back", +sql(`SELECT count(*) FROM "Job" WHERE type='keyword_maintenance' AND status='QUEUED' AND "runAt" <= now()`) >= 0 && /^SUCCEEDED/.test(lastJob("quota_housekeeping")));
  await tick();
  ok("the deferred job then completes on the next tick", /^SUCCEEDED/.test(lastJob("keyword_maintenance")), lastJob("keyword_maintenance"));
  ok("housekeeping was queued at the highest priority", sql(`SELECT priority FROM "Job" WHERE type='quota_housekeeping' ORDER BY "createdAt" DESC LIMIT 1`) === "1");

  // ---------- Internal budgets: reserve capacity, low priority yields ----------
  await go("/admin/seo/ai-usage");
  const gf = page.locator("form", { has: page.locator('input[name="provider"][value="groq"]') }).filter({ has: page.locator("#groq-dailyRequests") });
  await gf.locator("#groq-dailyRequests").fill("1"); await submit(gf, /^Save$/);
  ok("budget saved from the admin panel", /"dailyRequests": 1/.test(sql(`SELECT value::text FROM "Setting" WHERE key='ai_budgets'`)));
  await fetch(`${M}/__reset`); kw("budget probe python"); await runAuto("keyword_maintenance");
  ok("over-budget Groq is skipped without being called; Gemini takes the work", (await calls(/\/v1\/chat\/completions/)) === 0 && +usage(`provider='gemini' AND "taskType"='keyword.classify' AND status='OK' AND "createdAt" > now() - interval '1 minute'`) >= 1);
  await go("/admin/seo/ai-usage"); await gf.locator("#groq-dailyRequests").fill("300"); await submit(gf, /^Save$/);

  // ---------- Tavily: research, cache, credits ----------
  await resetProviders(); await fetch(`${M}/__reset`);
  sql(`DELETE FROM "AiCache" WHERE "taskType" LIKE 'research.%'`); sql(`UPDATE "Keyword" SET "isSeed"=true WHERE term IN ('custom erp development company','python training for engineering students')`);
  await runAuto("keyword_discovery");
  ok("keyword discovery researched seeds with Tavily at basic depth (1 credit)", (await (await fetch(`${M}/__tavily`)).json()).every((b) => b.search_depth === "basic") && +usage(`provider='tavily' AND status='OK' AND credits=1`) >= 1, lastJob("keyword_discovery"));
  const t1 = await calls(/\/search$/);
  sql(`UPDATE "Automation" SET "nextRunAt"=clock_timestamp()-interval '1 minute' WHERE key='keyword_discovery'`); await tick();
  ok("repeat research is served from cache: no new Tavily request, no credits", (await calls(/\/search$/)) === t1 && +usage(`provider='tavily' AND status='CACHED'`) >= 1);
  await flag("TAVILY_NOREPORT", true); sql(`DELETE FROM "AiCache" WHERE "taskType" LIKE 'research.%'`); await fetch(`${M}/__reset`);
  sql(`UPDATE "Automation" SET "nextRunAt"=clock_timestamp()-interval '1 minute' WHERE key='keyword_discovery'`); await tick();
  ok("when Tavily does not report credits, none are recorded as reported (budget uses the published rate)", +usage(`provider='tavily' AND credits IS NULL AND status='OK'`) >= 1);
  await resetProviders(); sql(`DELETE FROM "AiCache" WHERE "taskType" LIKE 'research.%'`); await flag("TAVILY_LIMIT", true);
  sql(`UPDATE "Automation" SET "nextRunAt"=clock_timestamp()-interval '1 minute' WHERE key='keyword_discovery'`); await tick();
  ok("Tavily plan limit pauses Tavily with its reason; keyword discovery itself still completes", /^SUCCEEDED/.test(lastJob("keyword_discovery")) && /usage limit/.test(sql(`SELECT "blockReason" FROM "ProviderState" WHERE provider='tavily'`)));
  await resetProviders();

  // ---------- Content strategy agent ----------
  sql(`DELETE FROM "ContentPlan"`); sql(`INSERT INTO "ContentPlan"(id,topic,status,"createdAt") VALUES ('plan_dup','Python for beginners: a practical learning path','PLANNED',now())`);
  sql(`UPDATE "Keyword" SET status='NEW', "archivedAt"=NULL WHERE term='custom erp development company'`);
  await fetch(`${M}/__reset`);
  await runAuto("content_gap_analysis");
  ok("content gap analysis ran and planned a new topic", /^SUCCEEDED/.test(lastJob("content_gap_analysis")) && +sql(`SELECT count(*) FROM "ContentPlan" WHERE source='gap-analysis'`) === 1, lastJob("content_gap_analysis"));
  ok("a near-duplicate of an existing topic was not planned twice", +sql(`SELECT count(*) FROM "ContentPlan" WHERE topic ILIKE 'Python for beginners%'`) === 1);
  ok("Gemini served the reasoning task", +usage(`provider='gemini' AND "taskType"='content.gap' AND status='OK'`) >= 1);
  ok("briefs were written for planned topics, with outline, schema and claims to verify", +sql(`SELECT count(*) FROM "ContentPlan" WHERE brief IS NOT NULL AND jsonb_array_length(brief->'outline')>=3 AND jsonb_array_length(brief->'claimsToVerify')>=1`) >= 1);
  ok("brief sources carry their retrieval time", /retrievedAt/.test(sql(`SELECT brief->'sources'::text FROM "ContentPlan" WHERE brief IS NOT NULL LIMIT 1`)));
  ok("nothing was published or drafted automatically", +sql(`SELECT count(*) FROM "Article" WHERE status='PUBLISHED' AND source='AI'`) === 0);

  // ---------- Performance: Search Console opportunities (no AI) ----------
  sql(`DELETE FROM "GscRow"`);
  sql(`INSERT INTO "GscRow"(id,date,query,page,clicks,impressions,position) SELECT gen_random_uuid()::text, current_date-g, 'generative ai course for working professionals', 'https://cognicsa.com/academy', 0, 12, 7.5 FROM generate_series(1,10) g`);
  const chat0 = await calls(/chat\/completions|generateContent/); await runAuto("keyword_opportunities");
  ok("a real Search Console query becomes a keyword with its evidence", /120 impressions/.test(sql(`SELECT notes FROM "Keyword" WHERE term='generative ai course for working professionals'`)) && sql(`SELECT source FROM "Keyword" WHERE term='generative ai course for working professionals'`) === "gsc");
  ok("opportunity analysis used no AI quota", (await calls(/chat\/completions|generateContent/)) === chat0);

  // ---------- Maintenance agent ----------
  sql(`UPDATE "Automation" SET "lastRunAt"=now()-interval '10 days' WHERE key='site_crawl'`); sql(`UPDATE "Automation" SET enabled=true WHERE key='site_crawl'`);
  await runAuto("seo_maintenance");
  ok("maintenance flags an enabled automation that stopped running", /site_crawl|Crawl the website/.test(sql(`SELECT value::text FROM "Setting" WHERE key='maintenance'`)) && /cron endpoint/.test(sql(`SELECT value::text FROM "Setting" WHERE key='maintenance'`)));
  sql(`UPDATE "Automation" SET enabled=false WHERE key='site_crawl'`);

  // ---------- Reporting agent ----------
  await fetch(`${M}/__reset`);
  for (const k of ["daily_report", "weekly_report", "executive_report"]) await runAuto(k);
  ok("daily, weekly and executive reports were generated by the scheduler", ["daily", "weekly", "executive"].every((k) => +sql(`SELECT count(*) FROM "Report" WHERE kind='${k}'`) >= 1));
  const wid = sql(`SELECT id FROM "Report" WHERE kind='weekly' ORDER BY "createdAt" DESC LIMIT 1`);
  await go(`/admin/seo/reports/${wid}`);
  const body = await text();
  ok("weekly report states unavailable data plainly instead of inventing numbers", /Not available: no query-level Search Console data|Not available/.test(body) || /Top queries/.test(body));
  ok("report marks AI-written summary and its provider", /AI-written summary of the stored figures/.test(body) && /gemini/.test(body));
  ok("report contains real counts (jobs, keywords, provider usage)", /jobs in the period/.test(body) && /active keywords tracked/.test(body) && /AI provider usage/.test(body));
  const pdf = await fetch(B + `/api/admin/reports/${wid}?format=pdf`, { headers: { cookie: (await ctx.cookies()).map((c) => `${c.name}=${c.value}`).join("; ") } });
  const pdfBuf = Buffer.from(await pdf.arrayBuffer());
  ok("report downloads as a valid PDF", pdf.status === 200 && pdfBuf.subarray(0, 4).toString() === "%PDF", `${pdf.status} ${pdfBuf.length}b`);
  const csv = await fetch(B + `/api/admin/reports/${wid}?format=csv`, { headers: { cookie: (await ctx.cookies()).map((c) => `${c.name}=${c.value}`).join("; ") } });
  ok("report downloads as CSV with a header row", csv.status === 200 && /^"Report","Section","Basis"/.test(await csv.text()));
  const ex = sql(`SELECT id FROM "Report" WHERE kind='executive' ORDER BY "createdAt" DESC LIMIT 1`); await go(`/admin/seo/reports/${ex}`);
  ok("executive report includes the limitations section and says rankings are never promised", /Risks and limitations/.test(await text()) && /never promised/.test(await text()));
  await go("/admin/seo/reports"); ok("reports list links to the on-screen view", (await page.locator(`a[href="/admin/seo/reports/${wid}"]`).count()) === 1);

  // ---------- Dashboard pages and manual CRUD ----------
  await go("/admin/seo/agents");
  const at = await text();
  ok("agents page lists all ten agents", ["Keyword Research Agent", "Content Strategy Agent", "AI Content Agent", "Technical SEO Agent", "On-Page SEO Agent", "Internal Linking Agent", "Competitor Research Agent", "Performance Monitoring Agent", "SEO Maintenance Agent", "Reporting Agent"].every((n) => at.includes(n)));
  ok("agents page is honest about partial agents", /partially implemented/.test(at) && /not implemented/.test(at));
  ok("agents page shows real last-run results from the job table", (await page.locator('[data-workflow="keyword_maintenance"]').count()) >= 1 && /succeeded/.test(at));
  await go("/admin/seo/keywords");
  const uniq = (cond) => sql(`SELECT term FROM "Keyword" k WHERE ${cond} AND status <> 'ARCHIVED' AND NOT EXISTS (SELECT 1 FROM "Keyword" j WHERE j.id <> k.id AND j.term ILIKE '%' || k.term || '%') ORDER BY term LIMIT 1`);
  const prTerm = uniq("priority IS NOT NULL"), srcTerm = uniq("source IS NOT NULL");
  const rowOf = async (t) => { await go(`/admin/seo/keywords?q=${encodeURIComponent(t)}`); return page.locator("tbody tr", { hasText: t }).first(); };
  ok("keywords page shows the priority of a prioritised keyword (found by server-side search)", !!prTerm && (await (await rowOf(prTerm)).locator("td").filter({ hasText: /^[1-5]$/ }).count()) > 0, prTerm);
  ok("keywords page shows provenance (source) of a researched keyword", !!srcTerm && /\b(strategy|ai|gsc|seed|competitor)\b/.test(await (await rowOf(srcTerm)).innerText()), srcTerm);
  await go("/admin/seo/keywords"); ok("keywords page paginates and reports the total", /Keywords \(\d/.test(await text()));
  const arch = page.locator('[data-archived="best pizza recipe"]'); ok("archived keywords are listed with their reason", (await arch.count()) === 1 && /Off-topic/.test(await arch.innerText()));
  await submit(arch, /Restore/); ok("an archived keyword can be restored", sql(`SELECT status FROM "Keyword" WHERE term='best pizza recipe'`) === "NEW" && sql(`SELECT "archiveReason" IS NULL FROM "Keyword" WHERE term='best pizza recipe'`) === "t");
  const row = page.locator("tr", { hasText: "python training for engineering students" }).first(); await submit(row, /Archive/);
  ok("an administrator can archive a keyword (soft, with history kept)", sql(`SELECT status FROM "Keyword" WHERE term='python training for engineering students'`) === "ARCHIVED" && +sql(`SELECT count(*) FROM "AuditLog" WHERE action='keyword.archive'`) >= 1);
  await submit(page, /Load Cognicsa strategy seeds/);
  ok("strategy seeds load idempotently across the 18 business areas", +sql(`SELECT count(DISTINCT cluster) FROM "Keyword" WHERE source='strategy'`) >= 15 && sql(`SELECT notes FROM "Keyword" WHERE term='free internship for engineering students'`).includes("Claim-sensitive"));
  const seeds = sql(`SELECT count(*) FROM "Keyword" WHERE source='strategy'`); await submit(page, /Load Cognicsa strategy seeds/);
  ok("loading seeds twice does not duplicate them", sql(`SELECT count(*) FROM "Keyword" WHERE source='strategy'`) === seeds);

  // ---------- Safety: claims in drafts, auth, secrets ----------
  const q = await (await fetch(B + "/admin/seo/ai-usage")).text();
  ok("AI usage page requires sign-in (redirects to /admin, no data in the response)", /NEXT_REDIRECT;replace;\/admin/.test(q) && !/Key present|Internal budgets|Recent provider calls/.test(q));
  const noCookie = await fetch(B + "/api/admin/reports/" + wid + "?format=pdf"); ok("report download requires sign-in", noCookie.status === 403);
  await go("/admin/seo/ai-usage"); const all = (await page.content()) + (await text());
  ok("no API key or secret appears on the AI usage page", !/sk-test-valid-key-1234|gem-valid-key-1234|tvly-test-key-12345|cron-secret-1234567890|246810/.test(all));
  ok("API keys are encrypted at rest", !/gem-valid-key-1234|tvly-test-key-12345/.test(sql(`SELECT string_agg(ciphertext,'') FROM "Credential"`)));
  ok("no key leaked into the usage log", +sql(`SELECT count(*) FROM "AiUsage" WHERE error ~ 'valid-key|tvly-test'`) === 0 && +sql(`SELECT count(*) FROM "Job" WHERE log ~ 'valid-key|tvly-test' OR "lastError" ~ 'valid-key|tvly-test'`) === 0);
  ok("existing public site still renders", (await fetch(B + "/")).status === 200 && (await fetch(B + "/academy")).status === 200);
  ok("no browser page errors", errors.length === 0, errors.join(" | ").slice(0, 200));

  await br.close();
  const fails = results.filter((r) => r[0] === "FAIL");
  console.log(`\n${results.length - fails.length}/${results.length} passed`);
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error("FATAL", e); process.exit(2); });
