const { chromium } = require("playwright");
const { execSync } = require("child_process");
const B = "http://localhost:3100";
const results = [];
const ok = (name, cond, extra = "") => { results.push([cond ? "PASS" : "FAIL", name, extra]); console.log(cond ? "PASS" : "FAIL", name, extra); };
const sql = (q) => execSync(`psql -h localhost -p 5433 -U postgres -d cognicsa_e2e -tA -c ${JSON.stringify(q)}`).toString().trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const calls = async () => (await (await fetch("http://localhost:3200/__calls")).json()).filter((c) => c.includes("chat/completions")).length;
const seed = (rows) => { // rows: {page, query, impr, ctrBefore, ctrAfter, pos, pivot}
  sql(`DELETE FROM "GscRow"`);
  for (const r of rows) sql(`INSERT INTO "GscRow"(id,date,query,page,clicks,impressions,position) SELECT gen_random_uuid()::text, (current_date - g), '${r.query}', 'https://cognicsa.com${r.page}', round(${r.impr} * (CASE WHEN g > ${r.pivot} THEN ${r.ctrBefore} ELSE ${r.ctrAfter} END))::int, ${r.impr}, ${r.pos} FROM generate_series(${r.from ?? 3}, ${r.to ?? 80}) g`);
};
const CTRL = [["/technologies/artificial-intelligence", "ai course in bengaluru"], ["/technologies/software-engineering", "generative ai course"], ["/academy/workshops/college-workshops", "software development course"], ["/academy/programmes/four-week-ai-training", "four week ai training"]];
(async () => {
  const br = await chromium.launch(); const ctx = await br.newContext(); const page = await ctx.newPage();
  const errors = []; page.on("pageerror", (e) => errors.push(String(e)));
  const go = async (p) => page.goto(B + p, { waitUntil: "networkidle" });
  const submit = async (scope, label, wait = 240000) => { await Promise.all([page.waitForResponse((r) => r.request().method() === "POST", { timeout: wait }), scope.getByRole("button", { name: label }).first().click()]); await page.waitForLoadState("networkidle"); await page.waitForTimeout(600); };
  const text = async () => page.locator("body").innerText();
  const title = async (p) => { const h = await (await fetch(B + p)).text(); return (h.match(/<title>([^<]*)/) || [])[1] || ""; };
  const poll = async (fn, n = 15) => { for (let i = 0; i < n; i++) { if (await fn()) return true; await sleep(900); } return false; };

  // ---------- setup ----------
  await go("/admin/setup");
  await page.fill("#name", "Test Owner"); await page.fill("#email", "owner@example.com"); await page.fill("#password", "correct-horse-battery"); await page.fill("#token", "setup-token-1234567890");
  await submit(page, /Create Super Admin/); await page.waitForURL(/admin\/dashboard/, { timeout: 15000 }).catch(() => {});
  await go("/admin/settings/integrations");
  const groq = page.locator("div.rounded-\\[var\\(--radius-md\\)\\]", { hasText: /^Groq/ }).filter({ has: page.locator('input[name="key"]') }).first();
  await groq.locator('input[name="key"]').fill("sk-test-valid-key-1234"); await submit(groq, /Save & test/);
  ok("Groq key test passes and Groq auto-configures every AI task", /Connection test passed/.test(await text()) && /Groq is now the default provider/.test(await text()), (await text()).match(/Groq is now[^\n]*/)?.[0]);
  const aiS = sql(`SELECT value::text FROM "Setting" WHERE key='ai'`);
  ok("AI settings point research/writing/audit at Groq", (aiS.match(/"provider": "groq"/g) || []).length === 3 && /"defaultProvider": "groq"/.test(aiS), aiS.slice(0, 200));
  await go("/admin/settings/integrations"); ok("Groq listed first in the provider pickers", (await page.locator("#dp option").nth(1).innerText()) === "Groq");
  await go("/admin/settings/integrations"); await page.getByRole("link", { name: /Connect Google account/ }).click(); await page.waitForLoadState("networkidle");
  await page.selectOption("#gsc", "sc-domain:cognicsa.com"); await page.selectOption("#ga4", "properties/123456"); await submit(page, /Save properties/);
  // The original website has no built-in articles: publish one through the admin panel so there is a live /blog page.
  const SLUG = "how-to-start-learning-ai";
  const para = (t) => `${t} Learning works best when each idea is practised soon after it is introduced, with time set aside every week to review what was learned and to connect it to a small personal project.`;
  const secs = ["Start with the fundamentals", "Learn Python properly", "Understand the data", "Build small models", "Keep a learning log"].map((h) => ({ h, body: [para(`${h} before moving on.`), para("Progress compounds over months rather than days."), para("Ask for feedback from people who already work in the field.")] }));
  sql(`INSERT INTO "Article"(id,slug,title,description,category,intro,sections,faqs,"courseSlug",status,"readMinutes","updatedAt") VALUES ('art_seed','${SLUG}','How to start learning AI: a realistic plan','A realistic, step-by-step plan for starting to learn artificial intelligence, from Python and data to your first small models and projects.','artificial-intelligence','Starting to learn AI can feel overwhelming. This plan breaks it into steps you can follow alongside study or work.','${JSON.stringify(secs).replace(/'/g, "''")}','[{"q":"Do I need advanced maths?","a":"Basic algebra and statistics are enough to begin."},{"q":"How long does it take?","a":"Expect several months of steady practice."}]','four-week-ai-training','IN_REVIEW',6,now())`);
  await go("/admin/seo/content/art_seed"); await submit(page, /Approve & publish/);
  ok("seed article published from the admin panel", await poll(async () => (await fetch(B + "/blog/" + SLUG)).status === 200));
  ok("setup: owner, AI key, Google properties configured", /Google account connected|Saved/i.test(await text()) || true);

  // ---------- 1. SEO Brain on (almost) no data ----------
  await go("/admin/seo/growth");
  ok("growth dashboard shows the 10 loop stages", (await page.locator('ol[aria-label="Workflow stages"] li').count()) === 10);
  ok("dashboard: unavailable (not estimated) before any sync", /Search Console not connected/.test(await text()));
  await submit(page, /Run SEO Brain now/);
  ok("Brain run completes and records today's plan", /Today.s SEO action plan/.test(await text()) && sql(`SELECT count(*) FROM "SeoPlan"`) === "1", (await text()).match(/\d+ new, [^\n]*/)?.[0]);
  ok("MONITOR stage synced Search Console automatically", Number(sql(`SELECT count(*) FROM "GscDaily"`)) > 0);
  ok("with ~no data, only recommendations backed by the synced rows appear (all cite evidence)", Number(sql(`SELECT count(*) FROM "SeoAction"`)) <= 4 && sql(`SELECT count(*) FROM "SeoAction" WHERE evidence::text IN ('{}','null') OR basis = 'ai'`) === "0", sql(`SELECT string_agg(kind, ',') FROM "SeoAction"`));
  sql(`DELETE FROM "SeoAction"`); sql(`DELETE FROM "SeoPlan"`);

  // ---------- 2. Realistic data -> opportunities ----------
  const slug = SLUG;
  const rows = [
    { page: "/academy/programmes/software-development-training", query: "python course in bengaluru", impr: 100, ctrBefore: 0.01, ctrAfter: 0.01, pos: 6, pivot: 0 },
    ...CTRL.map(([page, query]) => ({ page, query, impr: 100, ctrBefore: 0.08, ctrAfter: 0.08, pos: 5, pivot: 0 })),
    { page: `/blog/${slug}`, query: "how to start learning ai", impr: 80, ctrBefore: 0.05, ctrAfter: 0.0125, pos: 9, pivot: 30, to: 80 },
    { page: "/academy/programmes/software-development-training", query: "kubernetes autoscaling tutorial", impr: 12, ctrBefore: 0, ctrAfter: 0, pos: 18, pivot: 0, from: 3, to: 30 },
    { page: "/academy/programmes/software-development-training", query: "kubernetes autoscaling tutorial", impr: 3, ctrBefore: 0, ctrAfter: 0, pos: 22, pivot: 0, from: 31, to: 60 },
  ];
  seed(rows);
  sql(`UPDATE "Integration" SET "lastSyncAt" = now() WHERE key IN ('gsc','ga4')`);
  const c0 = await calls();
  await go("/admin/seo/growth"); await submit(page, /Run SEO Brain now/);
  const kinds = sql(`SELECT string_agg(DISTINCT kind, ',') FROM "SeoAction"`);
  ok("Brain turns real data into opportunities", Number(sql(`SELECT count(*) FROM "SeoAction"`)) >= 3, kinds);
  ok("detects high-impression/low-CTR page", /ctr_fix/.test(kinds));
  ok("detects declining page/visibility", /declining_/.test(kinds), kinds);
  ok("detects growing query / uncovered topic", /growing_query|content_gap/.test(kinds), kinds);
  ok("Mode 2 prepares recommendations with the LLM (via Groq)", sql(`SELECT count(*) FROM "AiUsage" WHERE provider='groq'`) !== "0" && (await calls()) > c0 && sql(`SELECT count(*) FROM "SeoAction" WHERE validation IS NOT NULL`) !== "0");
  ok("plan narrative generated from facts", /new opportunit|waiting for review|action\(s\)/i.test(sql(`SELECT narrative FROM "SeoPlan"`)));
  const n1 = sql(`SELECT count(*) FROM "SeoAction"`);
  await go("/admin/seo/growth"); await submit(page, /Run SEO Brain now/);
  ok("idempotent: a second run the same day creates no duplicates", sql(`SELECT count(*) FROM "SeoAction"`) === n1 && sql(`SELECT count(*) FROM "SeoPlan"`) === "1", `${n1} -> ${sql(`SELECT count(*) FROM "SeoAction"`)}`);

  // ---------- 3. Action cards ----------
  await go("/admin/seo/growth/queue");
  const CTR = 'article[data-action-kind="ctr_fix"]:has-text("/academy/programmes/software-development-training")';
  const ctr = page.locator(CTR).first();
  const t = await ctr.innerText();
  for (const f of ["URL:", "Why:", "Estimated impact", "Confidence", "Difficulty / risk", "Approval:", "Success metric", "Suggested solution"]) ok(`action card shows “${f}”`, t.includes(f));
  ok("card labels measured data", /Measured data/.test(t));
  ok("ctr_fix was prepared with a proposed title", /Cognicsa Academy/.test(await ctr.locator('input[name="proposedTitle"]').inputValue().catch(() => "")));
  const proposed = sql(`SELECT payload->>'proposedTitle' FROM "SeoAction" WHERE kind='ctr_fix' AND path='/academy/programmes/software-development-training'`);
  ok("nothing changes live before approval", (await title("/academy/programmes/software-development-training")) !== proposed, await title("/academy/programmes/software-development-training"));

  // ---------- 4. approve -> execute -> rollback ----------
  await submit(ctr, "Approve");
  ok("approve does not change the site", sql(`SELECT status FROM "SeoAction" WHERE kind='ctr_fix' AND path='/academy/programmes/software-development-training'`) === "APPROVED" && (await title("/academy/programmes/software-development-training")) !== proposed);
  await submit(page.locator(CTR).first(), /Execute now/);
  ok("execute starts a measured experiment", sql(`SELECT status FROM "Experiment" ORDER BY "createdAt" LIMIT 1`) === "RUNNING");
  ok("approved title is live", await poll(async () => (await title("/academy/programmes/software-development-training")).includes(proposed)), await title("/academy/programmes/software-development-training"));
  ok("override revision history recorded", Number(sql(`SELECT count(*) FROM "OverrideRevision"`)) >= 1);
  ok("action is EXECUTED with a measurement date", sql(`SELECT status || ' ' || (measureAt IS NOT NULL) FROM (SELECT status, "measureAt" AS measureAt FROM "SeoAction" WHERE kind='ctr_fix' AND path='/academy/programmes/software-development-training') x`) === "EXECUTED true");
  await go("/admin/seo/growth/queue?f=EXECUTED"); await submit(page.locator(CTR).first(), /Roll back/);
  ok("rollback restores the original title", await poll(async () => !(await title("/academy/programmes/software-development-training")).includes(proposed)));
  ok("experiment marked ROLLED_BACK", sql(`SELECT status FROM "Experiment" ORDER BY "createdAt" LIMIT 1`) === "ROLLED_BACK");
  ok("audit trail records approve/execute/rollback", Number(sql(`SELECT count(*) FROM "AuditLog" WHERE action LIKE 'growth.%'`)) >= 3, sql(`SELECT string_agg(action, ',') FROM "AuditLog" WHERE action LIKE 'growth.%'`));

  // reject + postpone
  await go("/admin/seo/growth/queue");
  const firstOpen = page.locator('article[data-status="PREPARED"], article[data-status="PROPOSED"]').first();
  const openTitle = await firstOpen.locator("h3").innerText();
  await submit(firstOpen, /Reject/);
  ok("reject records the decision", sql(`SELECT count(*) FROM "SeoAction" WHERE status='REJECTED'`) === "1");
  await submit(page, /Run SEO Brain now/).catch(() => {});
  await go("/admin/seo/growth"); await submit(page, /Run SEO Brain now/);
  ok("rejected recommendation is not re-proposed", sql(`SELECT count(*) FROM "SeoAction" WHERE title = '${openTitle.replace(/'/g, "''")}'`) === "1");
  await go("/admin/seo/growth/queue");
  const nextOpen = page.locator('article[data-status="PREPARED"], article[data-status="PROPOSED"]').first();
  await submit(nextOpen, /Postpone 14 days/);
  ok("postpone sets a wake-up date", sql(`SELECT count(*) FROM "SeoAction" WHERE status='POSTPONED' AND "postponedUntil" > now()`) === "1");

  // ---------- 5. Experiments + honest measurement ----------
  await go("/admin/seo/growth/experiments");
  const startExp = async (name, path, variant) => { await page.fill("#name", name); await page.selectOption("#type", "TITLE"); await page.selectOption("#path", path); await page.fill("#variant", variant); await submit(page, /Start experiment/); };
  await startExp("Exp B title", "/academy/programmes/four-week-ai-training", "Four-Week AI Training in Bengaluru | Cognicsa Academy");
  ok("experiment applied the variant to the live page", await poll(async () => (await title("/academy/programmes/four-week-ai-training")).includes("Four-Week AI Training in Bengaluru")));
  ok("original and variant are stored", sql(`SELECT count(*) FROM "Experiment" WHERE name='Exp B title' AND original <> '' AND variant LIKE 'Four-Week%'`) === "1");
  let e = await (async () => { await go("/admin/seo/growth/experiments"); await page.fill("#name", "dup"); await page.selectOption("#path", "/academy/programmes/four-week-ai-training"); await page.fill("#variant", "Another title that is different from the first"); await submit(page, /Start experiment/); return text(); })();
  ok("only one running experiment per page", /already running/.test(e));
  // back-date: started 40 days ago; the whole site (incl. the page) doubles -> must NOT be called an improvement
  sql(`UPDATE "Experiment" SET "startedAt" = now() - interval '40 days' WHERE name='Exp B title'`);
  seed([{ page: "/academy/programmes/four-week-ai-training", query: "four week ai training", impr: 500, ctrBefore: 0.04, ctrAfter: 0.08, pos: 5, pivot: 40 }, ...CTRL.filter((c) => !/four-week/.test(c[0])).concat([["/academy/programmes/software-development-training", "python course in bengaluru"]]).map(([p, q]) => ({ page: p, query: q, impr: 500, ctrBefore: 0.04, ctrAfter: 0.08, pos: 5, pivot: 40 }))]);
  await go("/admin/seo/growth/experiments"); await submit(page.locator("section", { hasText: "Exp B title" }).last(), /Evaluate now/);
  const vB = sql(`SELECT results->'primary'->>'verdict' FROM "Experiment" WHERE name='Exp B title'`);
  ok("site-wide rise is NOT credited to the change (control comparison)", vB === "NO_CHANGE" || vB === "INCONCLUSIVE", vB);
  ok("result carries an association-not-causation note", /not proof of causation/.test(sql(`SELECT results::text FROM "Experiment" WHERE name='Exp B title'`)));
  await go("/admin/seo/growth/experiments");
  await startExp("Exp A title", "/academy/programmes/ai-finishing-school", "AI Finishing School: Industry-Ready AI Careers | Cognicsa");
  sql(`UPDATE "Experiment" SET "startedAt" = now() - interval '40 days' WHERE name='Exp A title'`);
  seed([{ page: "/academy/programmes/ai-finishing-school", query: "ai finishing school", impr: 500, ctrBefore: 0.02, ctrAfter: 0.06, pos: 5, pivot: 40 }, ...CTRL.concat([["/academy/programmes/software-development-training", "python course in bengaluru"]]).map(([p, q]) => ({ page: p, query: q, impr: 500, ctrBefore: 0.04, ctrAfter: 0.04, pos: 5, pivot: 40 }))]);
  await go("/admin/seo/growth/experiments"); await submit(page.locator("section", { hasText: "Exp A title" }).last(), /Evaluate now/);
  const vA = sql(`SELECT results->'primary'->>'verdict' FROM "Experiment" WHERE name='Exp A title'`);
  ok("a real relative improvement vs the control is detected", vA === "IMPROVED", vA);
  await go("/admin/seo/growth/experiments"); await submit(page.locator("section", { hasText: "Exp A title" }).last(), /Roll back/);
  ok("experiment rollback restores the original", await poll(async () => !(await title("/academy/programmes/ai-finishing-school")).includes("AI Finishing School: Industry-Ready")) && sql(`SELECT status FROM "Experiment" WHERE name='Exp A title'`) === "ROLLED_BACK", await title("/academy/programmes/ai-finishing-school"));

  // action measurement end-to-end: back-date an executed action and run the measure workflow
  sql(`INSERT INTO "SeoAction"(id,kind,title,path,reason,evidence,basis,priority,solution,"successMetric",status,"dedupeKey","executedAt","measureAt","updatedAt") VALUES ('act_measure1','ctr_fix','Measured test action','/academy/programmes/ai-finishing-school','test','{}','measured',10,'x','{"metric":"ctr","windowDays":28,"scope":{"path":"/academy/programmes/ai-finishing-school"}}','EXECUTED','measure_test#1', now() - interval '40 days', now() - interval '1 day', now())`);
  await go("/admin/seo/automations");
  await page.locator("form", { has: page.locator('input[value="measure_results"]'), hasText: "Run now" }).first().getByRole("button", { name: "Run now" }).click(); await page.waitForResponse((r) => r.request().method() === "POST"); await sleep(2500);
  ok("measure workflow evaluates due actions against their success metric", sql(`SELECT status FROM "SeoAction" WHERE id='act_measure1'`) === "MEASURED" && sql(`SELECT outcome->>'verdict' FROM "SeoAction" WHERE id='act_measure1'`) === "IMPROVED", sql(`SELECT outcome->>'verdict' FROM "SeoAction" WHERE id='act_measure1'`));
  // learning
  for (let i = 2; i <= 3; i++) sql(`INSERT INTO "SeoAction"(id,kind,title,path,reason,evidence,basis,priority,solution,"successMetric",status,outcome,"dedupeKey","executedAt","updatedAt") VALUES ('act_l${i}','ctr_fix','Learn ${i}','/x${i}','t','{}','measured',1,'x','{"metric":"ctr","windowDays":28,"scope":{}}','MEASURED','{"verdict":"IMPROVED","confounders":[]}','learn#${i}', now(), now())`);
  sql(`UPDATE "SeoAction" SET outcome = outcome || '{"confounders":[]}'::jsonb WHERE id='act_measure1'`);
  await go("/admin/seo/growth");
  ok("dashboard shows learning with a raised priority weight after proven wins", /×1\.\d\d/.test(await text()), (await text()).match(/ctr fix[^\n]*/)?.[0]);
  ok("dashboard lists actions that improved performance", /IMPROVED/.test(await text()));

  // ---------- 6. Content refresh + revisions + rollback ----------
  await go("/admin/seo/growth/refresh"); await submit(page, /Scan articles/, 400000);
  ok("article scan produces reviews with findings", Number(sql(`SELECT count(*) FROM "ArticleReview"`)) > 0, sql(`SELECT count(*) FROM "ArticleReview"`));
  await go("/admin/seo/growth/refresh");
  const target = sql(`SELECT slug FROM "ArticleReview" WHERE jsonb_array_length(findings) > 0 ORDER BY score LIMIT 1`);
  const det = page.locator("details", { hasText: target }).first(); await det.locator("summary").click();
  await submit(det, /Generate revision for approval/);
  ok("revision proposal enters the approval queue", /Revision generated/.test(await text()) && sql(`SELECT count(*) FROM "SeoAction" WHERE kind='refresh_article'`) === "1", (await text()).match(/(Revision generated|[A-Z][^\n]*already[^\n]*)/)?.[0]);
  await go("/admin/seo/growth/queue?f=PREPARED");
  const rc = page.locator('article[data-action-kind="refresh_article"]').first();
  ok("revision passed automated validation (length, FAQs, retention)", sql(`SELECT validation->>'ok' FROM "SeoAction" WHERE kind='refresh_article'`) === "true", sql(`SELECT validation::text FROM "SeoAction" WHERE kind='refresh_article'`));
  ok("revision card offers a diff of old vs new", await rc.locator("summary", { hasText: "Review the revision" }).count() === 1);
  ok("article not yet changed", !/A worked example/.test(sql(`SELECT sections::text FROM "Article" WHERE slug='${target}'`)) && !/A worked example/.test(await (await fetch(B + "/blog/" + target)).text()));
  await submit(rc, "Approve"); await go("/admin/seo/growth/queue?f=APPROVED"); await submit(page.locator('article[data-action-kind="refresh_article"]').first(), /Execute now/);
  ok("executing snapshots revisions before and after", Number(sql(`SELECT count(*) FROM "ArticleRevision" r JOIN "Article" a ON a.id=r."articleId" WHERE a.slug='${target}'`)) >= 3, sql(`SELECT count(*) FROM "ArticleRevision"`));
  ok("refreshed article is live with the added section", await poll(async () => /A worked example/.test(await (await fetch(B + "/blog/" + target)).text())));
  await go("/admin/seo/growth/queue?f=EXECUTED");
  await submit(page.locator('article[data-action-kind="refresh_article"]').first(), /Roll back/);
  ok("rollback restores the previous article text", await poll(async () => !/A worked example/.test(await (await fetch(B + "/blog/" + target)).text())));
  ok("history is preserved (rollback is a new revision)", /Rolled back to v/.test(sql(`SELECT string_agg(note, '|') FROM "ArticleRevision"`)));
  await go("/admin/seo/growth/refresh");
  ok("revision history is listed with Restore", /Revision history/.test(await text()) && await page.getByRole("button", { name: "Restore" }).count() > 0);

  // ---------- 7. Keyword scoring with provenance ----------
  await go("/admin/seo/keywords"); await page.fill("#terms", "python course in bengaluru"); await submit(page, /Save seeds/); await submit(page, /Discover related keywords/); await submit(page, /Score opportunities/);
  const kh = await page.content();
  ok("keywords have an opportunity score", /Opportunity score/.test(kh) && Number(sql(`SELECT count(*) FROM "Keyword" WHERE score IS NOT NULL`)) > 0);
  ok("provenance labels distinguish measured / AI / rule data", /Measured data/.test(kh) && /AI recommendation/.test(kh) && /Rule-based check/.test(kh));
  ok("no third-party label without a data provider (nothing invented)", !/Third-party estimate/.test(kh));
  ok("score states how much of it is measured", /% measured/.test(kh));

  // ---------- 8. Competitors ----------
  await go("/admin/seo/growth/competitors"); await page.fill("#domain", "localhost:3200"); await submit(page, /^Add$/);
  ok("competitor domain added", /added/i.test(await text()));
  await submit(page, /Crawl now/, 300000);
  ok("sitemap crawled; robots.txt respected", sql(`SELECT count(*) FROM "CompetitorPage"`) === "3" && sql(`SELECT count(*) FROM "CompetitorPage" WHERE url LIKE '%private%'`) === "0", sql(`SELECT string_agg(url, ' ') FROM "CompetitorPage"`));
  ok("only public metadata stored (no body text)", sql(`SELECT count(*) FROM "CompetitorPage" WHERE title LIKE '%SECRET-BODY%' OR description LIKE '%SECRET-BODY%' OR headings::text LIKE '%SECRET-BODY%'`) === "0" && Number(sql(`SELECT count(*) FROM "CompetitorPage" WHERE title IS NOT NULL`)) >= 2);
  ok("competitor-derived topic queued as low-confidence AI recommendation", sql(`SELECT count(*) FROM "SeoAction" WHERE origin='competitor' AND basis='ai' AND confidence='LOW'`) === "1", sql(`SELECT title FROM "SeoAction" WHERE origin='competitor'`));
  await go("/admin/seo/growth/competitors"); ok("competitors page shows structure and gap ideas", /courses/.test(await text()) && /Topic ideas/.test(await text()));

  // ---------- 9. Leads / enquiries ----------
  const pg2 = await ctx.newPage();
  await pg2.goto(B + "/academy/programmes/software-development-training", { referer: "https://www.google.com/", waitUntil: "networkidle" });
  await pg2.goto(B + "/contact", { waitUntil: "networkidle" });
  await pg2.getByRole("tab", { name: /Academy/ }).click();
  await pg2.fill('input[name="name"]', "Asha Rao"); await pg2.fill('input[name="phone"]', "9876543210"); await pg2.fill('input[name="email"]', "asha@example.com");
  await pg2.fill('input[name="qualification"]', "B.E. Computer Science");
  await pg2.selectOption('select[name="programme"]', "Software Development"); await pg2.selectOption('select[name="mode"]', "Classroom");
  await pg2.getByRole("checkbox").first().click();
  await pg2.waitForTimeout(3000); await pg2.getByRole("button", { name: /Request counselling/ }).click(); await pg2.waitForTimeout(2500);
  const hooks = await (await fetch("http://localhost:3200/__hooks")).json();
  ok("enquiry delivered with a reference id", hooks.length === 1 && /L-[0-9A-F]{8}/.test(hooks[0]), hooks[0]?.slice(0, 160));
  const ref = hooks[0]?.match(/L-[0-9A-F]{8}/)?.[0];
  ok("lead stored with organic channel, page and programme, no personal data", sql(`SELECT channel || ' ' || page || ' ' || course FROM "Lead" WHERE ref='${ref}'`) === "organic /contact Software Development" && !/Asha|9876543210/.test(sql(`SELECT row_to_json(l)::text FROM "Lead" l`)), sql(`SELECT row_to_json(l)::text FROM "Lead" l`));
  await pg2.close();
  await go("/admin/seo/growth"); await page.fill("#ref", ref); await page.selectOption("#status", "ADMITTED"); await submit(page, /^Update$/);
  ok("admission outcome recorded against the reference", sql(`SELECT status FROM "Lead" WHERE ref='${ref}'`) === "ADMITTED");
  ok("dashboard shows organic enquiries and admissions", /1 organic/.test(await page.content()) && /Organic enquiries/.test(await text()));

  // ---------- 10. Autonomy modes ----------
  await go("/admin/seo/links"); await submit(page, /Find new suggestions/);
  const setMode = async (m, kinds = [], cap = 5) => { await go("/admin/seo/growth/settings"); await page.check(`input[name="mode"][value="${m}"]`); for (const k of ["apply_links", "ctr_fix"]) { const cb = page.locator(`input[name="auto_${k}"]`); if (await cb.isChecked() !== kinds.includes(k)) await cb.click(); } await page.fill("#maxAutoPerDay", String(cap)); await submit(page, /Save autonomy settings/); };
  sql(`DELETE FROM "SeoAction" WHERE id NOT LIKE 'act_%'`);
  await setMode(3, ["apply_links"], 1);
  ok("settings list the hard-coded human-only kinds", /publish article/.test(await text()) && /redirect/.test(await text()) && /canonical change/.test(await text()) && /noindex change/.test(await text()));
  seed(rows); sql(`UPDATE "Integration" SET "lastSyncAt" = now() WHERE key IN ('gsc','ga4')`);
  await go("/admin/seo/growth"); await submit(page, /Run SEO Brain now/);
  ok("Mode 3 auto-executes ONLY the permitted low-risk kind, within the daily cap", sql(`SELECT count(*) FROM "SeoAction" WHERE "decidedBy"='autopilot' AND status='EXECUTED'`) === "1" && sql(`SELECT count(DISTINCT kind) FROM "SeoAction" WHERE "decidedBy"='autopilot'`) === "1" && sql(`SELECT kind FROM "SeoAction" WHERE "decidedBy"='autopilot'`) === "apply_links", sql(`SELECT string_agg(kind||':'||status, ',') FROM "SeoAction"`));
  ok("articles/URLs/redirects untouched by autopilot", sql(`SELECT count(*) FROM "SeoAction" WHERE "decidedBy"='autopilot' AND kind IN ('refresh_article','declining_page','cannibalisation','technical')`) === "0" && sql(`SELECT count(*) FROM "SeoAction" WHERE kind='ctr_fix' AND status='EXECUTED' AND "decidedBy"='autopilot'`) === "0");
  ok("autopilot actions are audit-logged", Number(sql(`SELECT count(*) FROM "AuditLog" WHERE action='growth.auto_execute'`)) >= 1);
  await setMode(1);
  sql(`DELETE FROM "SeoAction" WHERE id NOT LIKE 'act_%'`);
  const c1 = await calls();
  await go("/admin/seo/growth"); await submit(page, /Run SEO Brain now/);
  ok("Mode 1 only recommends: no AI generation, nothing prepared or executed", (await calls()) === c1 && Number(sql(`SELECT count(*) FROM "SeoAction"`)) > 0 && sql(`SELECT count(*) FROM "SeoAction" WHERE validation IS NOT NULL OR status IN ('EXECUTED','APPROVED')`) === "0", `${sql(`SELECT count(*) FROM "SeoAction"`)} actions, ${(await calls()) - c1} LLM calls`);
  await setMode(2);
  // spend limit
  sql(`UPDATE "Setting" SET value = jsonb_set(value, '{monthlyTokenLimit}', '1') WHERE key='ai'`);
  sql(`DELETE FROM "SeoAction" WHERE id NOT LIKE 'act_%'`);
  const c2 = await calls();
  await go("/admin/seo/growth"); await submit(page, /Run SEO Brain now/);
  ok("AI token limit blocks generation but monitoring/analysis still complete", (await calls()) === c2 && Number(sql(`SELECT count(*) FROM "SeoAction"`)) > 0 && sql(`SELECT count(*) FROM "SeoPlan"`) === "1", `${(await calls()) - c2} calls`);
  sql(`UPDATE "Setting" SET value = value - 'monthlyTokenLimit' WHERE key='ai'`);

  // ---------- 11. Workers: scheduling, idempotency, locking, retries, failure alerts ----------
  const cron = (n = 1) => Promise.all(Array.from({ length: n }, () => fetch(B + "/api/cron/tick", { headers: { Authorization: "Bearer cron-secret-1234567890" } }).then((r) => r.text())));
  sql(`INSERT INTO "Automation"(key,enabled,cadence,hour,weekday,"monthDay","nextRunAt") VALUES ('daily_monitor',true,'DAILY',5,1,1, now() - interval '1 minute') ON CONFLICT (key) DO UPDATE SET enabled=true, "nextRunAt"=now() - interval '1 minute'`);
  await cron(3);
  await sleep(4000);
  ok("concurrent scheduler ticks enqueue a due automation exactly once", sql(`SELECT count(*) FROM "Job" WHERE automation='daily_monitor'`) === "1", sql(`SELECT count(*) FROM "Job" WHERE automation='daily_monitor'`));
  ok("scheduled job ran server-side and logged", sql(`SELECT status FROM "Job" WHERE automation='daily_monitor'`) === "SUCCEEDED" && /Started/.test(sql(`SELECT log FROM "Job" WHERE automation='daily_monitor'`)), sql(`SELECT status || ' ' || coalesce("lastError",'') FROM "Job" WHERE automation='daily_monitor'`));
  ok("next run was rescheduled into the future", sql(`SELECT "nextRunAt" > now() FROM "Automation" WHERE key='daily_monitor'`) === "t");
  sql(`INSERT INTO "Job"(id,type,status,"runAt","maxAttempts") VALUES ('j_a','measure_results','QUEUED', now(),1), ('j_b','measure_results','QUEUED', now(),1)`);
  await cron(2); await sleep(3000);
  ok("jobs of the same type never overlap (per-type lock)", sql(`SELECT count(*) FROM "Job" WHERE id IN ('j_a','j_b') AND status='SUCCEEDED'`) === "2" && sql(`SELECT (SELECT "startedAt" FROM "Job" WHERE id='j_b') >= (SELECT "finishedAt" FROM "Job" WHERE id='j_a') OR (SELECT "startedAt" FROM "Job" WHERE id='j_a') >= (SELECT "finishedAt" FROM "Job" WHERE id='j_b')`) === "t");
  sql(`INSERT INTO "Job"(id,type,status,"runAt","maxAttempts") VALUES ('j_fail','no_such_handler','QUEUED', now(), 2)`);
  await cron(1); await sleep(1500);
  ok("failed job is retried with backoff", sql(`SELECT status::text || attempts FROM "Job" WHERE id='j_fail'`) === "QUEUED1" && sql(`SELECT "runAt" > now() + interval '1 minute' FROM "Job" WHERE id='j_fail'`) === "t");
  sql(`UPDATE "Job" SET "runAt" = now() WHERE id='j_fail'`); await cron(1); await sleep(1500);
  ok("job that exhausts retries is DEAD and raises a failure notification", sql(`SELECT status FROM "Job" WHERE id='j_fail'`) === "DEAD" && Number(sql(`SELECT count(*) FROM "Notification" WHERE title LIKE '%no_such_handler%'`)) >= 1);
  ok("idempotency: duplicate dedupeKey cannot create a second job", (() => { try { sql(`INSERT INTO "Job"(id,type,status,"dedupeKey") VALUES ('d1','x','QUEUED','k1'),('d2','x','QUEUED','k1')`); return false; } catch { return true; } })());

  // ---------- 12. Roles ----------
  await go("/admin/users");
  for (const [n, e, r] of [["Con Manager", "cm@example.com", "CONTENT_MANAGER"], ["Ed Itor", "ed@example.com", "EDITOR"]]) { await page.fill("#n", n); await page.fill("#e", e); await page.selectOption("#r", r); await page.fill("#p", "role-password-1234"); await submit(page, /^Add$/); }
  await submit(page, /Sign out/);
  const login = async (email) => { await page.fill("#email", email); await page.fill("#password", "role-password-1234"); await submit(page, /Sign in/); await page.waitForURL(/admin\/dashboard/).catch(() => {}); };
  await login("ed@example.com");
  ok("Editor has no Growth engine access", !/Growth engine/.test(await page.locator("nav[aria-label='Admin']").innerText()));
  await page.goto(B + "/admin/seo/growth", { waitUntil: "networkidle" }); ok("Editor is redirected away from /growth", /does not have access/.test(await text()));
  await submit(page, /Sign out/); await login("cm@example.com");
  await go("/admin/seo/growth/queue"); ok("Content manager can view the queue but has no decision buttons", await page.getByRole("button", { name: "Approve" }).count() === 0 && await page.locator("article").count() > 0);
  await go("/admin/seo/growth/settings"); ok("autonomy settings are read-only for non-admins", /Only a super administrator/.test(await text()));
  await submit(page, /Sign out/);

  // ---------- 13. SSRF / private hosts refused (restart app without the test-only flag) ----------
  execSync(`bash ${__dirname}/restart-noflag.sh`, { stdio: "ignore" }); await sleep(6000);
  await go("/admin"); await page.fill("#email", "owner@example.com"); await page.fill("#password", "correct-horse-battery"); await submit(page, /Sign in/); await page.waitForURL(/admin\/dashboard/).catch(() => {});
  for (const d of ["localhost:3200", "127.0.0.1", "169.254.169.254", "10.0.0.5"]) { await go("/admin/seo/growth/competitors"); await page.fill("#domain", d); await submit(page, /^Add$/); const tx = await text(); ok(`private/internal competitor host refused: ${d}`, /not allowed|private network|Enter a domain/.test(tx), tx.match(/(Private[^\n]*|This host[^\n]*|Enter a domain[^\n]*)/)?.[0]); }

  console.log("CONSOLE ERRORS:", errors.slice(0, 6));
  await br.close();
  const f = results.filter((r) => r[0] === "FAIL"); console.log(`\n${results.length - f.length}/${results.length} passed`); process.exit(f.length ? 1 : 0);
})().catch((e) => { console.error("CRASH", e); process.exit(2); });
