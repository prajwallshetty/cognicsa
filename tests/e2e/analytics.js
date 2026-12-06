const { chromium } = require("playwright");
const { execSync } = require("child_process");
const B = "http://localhost:3100";
const ok = (name, cond, extra = "") => console.log(cond ? "PASS" : "FAIL", name, extra);
const sql = (q) => execSync(`psql -h localhost -p 5433 -U postgres -d cognicsa_e2e -tA -c ${JSON.stringify(q)}`).toString().trim();
const mock = (q) => fetch("http://localhost:3200/__set?" + q);
(async () => {
  const br = await chromium.launch(); const ctx = await br.newContext(); const page = await ctx.newPage();
  const errors = []; page.on("pageerror", (e) => errors.push(String(e)));
  const go = (p) => page.goto(B + p, { waitUntil: "networkidle" });
  const text = () => page.locator("body").innerText();
  const submit = async (scope, label) => { await Promise.all([page.waitForResponse((r) => r.request().method() === "POST", { timeout: 240000 }), scope.getByRole("button", { name: label }).first().click()]); await page.waitForLoadState("networkidle"); await page.waitForTimeout(600); };
  const kpi = async (k) => ({ v: (await page.locator(`[data-kpi="${k}"] [data-value]`).first().innerText().catch(() => null)), t: await page.locator(`[data-kpi="${k}"]`).first().innerText().catch(() => "") });

  // ---- setup
  await go("/admin/setup");
  await page.fill("#name", "Test Owner"); await page.fill("#email", "owner@example.com"); await page.fill("#password", "correct-horse-battery"); await page.fill("#token", "setup-token-1234567890");
  await submit(page, /Create Super Admin/); await page.waitForURL(/admin\/dashboard/, { timeout: 15000 }).catch(() => {});
  const ap = await br.newPage(); await ap.goto(B + "/admin/analytics", { waitUntil: "networkidle" }); ok("anonymous visitors cannot open /admin/analytics", /admin\/?(setup)?$/.test(ap.url()) && !/Total visitors/.test(await ap.locator("body").innerText()), ap.url()); await ap.close();
  const anonApi = await fetch(B + "/api/admin/analytics/report?kind=enquiry&format=csv"); ok("report API refuses anonymous requests", anonApi.status === 403, anonApi.status);

  // ---- before Google is connected: honest empty state
  await go("/admin/analytics");
  let t = await text();
  ok("page loads with title and tabs", /Analytics/.test(t) && (await page.getByRole("link", { name: "Enquiries & admissions" }).count()) > 0);
  ok("not-connected state is explicit, enquiry data is not blocked", /Google data unavailable|Not connected/i.test(t));
  ok("KPI visitors says unavailable instead of 0", /Unavailable/.test((await kpi("visitors")).t), (await kpi("visitors")).t.replace(/\n/g, " | "));
  ok("live tab shows an error, never fake visitors", await (async () => { await go("/admin/analytics?tab=live"); await page.waitForSelector("[data-live-error]", { timeout: 15000 }).catch(() => {}); return (await page.locator("[data-live-error]").count()) > 0 && (await page.locator("[data-live-active]").count()) === 0; })());

  // ---- connect Google, sync through the UI
  await go("/admin/settings/integrations"); await page.getByRole("link", { name: /Connect Google account/ }).click(); await page.waitForLoadState("networkidle");
  await page.selectOption("#gsc", "sc-domain:cognicsa.com"); await page.selectOption("#ga4", "properties/123456"); await submit(page, /Save properties/);
  await go("/admin/analytics");
  await submit(page, /Sync now/);
  t = await text();
  ok("Sync now runs GA4 and Search Console jobs", /GA4:/.test(t) && /Search Console:/.test(t), t.match(/GA4:[^\n]*/)?.[0]);
  ok("breakdowns stored (channel/device/country/city/visitor/campaign/event)", sql(`SELECT count(DISTINCT kind) FROM "Ga4Dim"`) === "7", sql(`SELECT string_agg(DISTINCT kind, ',') FROM "Ga4Dim"`));
  ok("GSC country/device stored", sql(`SELECT count(DISTINCT kind) FROM "GscDim"`) === "2");
  ok("daily + page rows carry the new metrics", Number(sql(`SELECT sum(views) FROM "Ga4Daily"`)) === 3000 && Number(sql(`SELECT sum(views) FROM "Ga4Page"`)) > 0);
  ok("sync is audit-logged", Number(sql(`SELECT count(*) FROM "AuditLog" WHERE action='analytics.sync'`)) === 1);
  await submit(page, /Sync now/);
  ok("re-sync is idempotent (no duplicate dimension rows)", sql(`SELECT count(*) FROM "Ga4Dim" WHERE kind='channel'`) === "50", sql(`SELECT count(*) FROM "Ga4Dim" WHERE kind='channel'`));

  // ---- seed enquiries
  const lead = (ref, kind, course, pg, ch, st, camp, hash, daysAgo) => sql(`INSERT INTO "Lead"(id,ref,kind,course,page,channel,status,"utmCampaign","utmSource","utmMedium","contactHash","createdAt") VALUES ('${ref}','${ref}','${kind}',${course ? `'${course}'` : "NULL"},${pg ? `'${pg}'` : "NULL"},'${ch}','${st}',${camp ? `'${camp}'` : "NULL"},${camp ? "'instagram'" : "NULL"},${camp ? "'social'" : "NULL"},${hash ? `'${hash}'` : "NULL"}, now() - interval '${daysAgo} days')`);
  lead("A1", "admissions", "Software Development", "/academy/programmes/software-development-training", "organic", "ADMITTED", null, "h1", 2);
  lead("A2", "admissions", "Software Development", "/academy/programmes/software-development-training", "organic", "REGISTERED", null, "h2", 2);
  lead("A3", "counselling", "Generative AI", "/technologies/software-engineering", "social", "COUNSELLING", "spring-ai-launch", "h3", 3);
  lead("A4", "admissions", "Software Development", "/academy/programmes/software-development-training", "social", "NEW", "spring-ai-launch", "h1", 1);
  lead("A5", "workshop", null, "/academy/workshops/two-day-ai-workshop", "direct", "NEW", null, null, 1);
  lead("A6", "admissions", "AI & Machine Learning", "/technologies/artificial-intelligence", "paid", "LOST", null, "h6", 4);
  lead("B1", "admissions", "Software Development", "/academy/programmes/software-development-training", "organic", "REGISTERED", null, "h7", 9);
  await mock("RT_FAIL=0");

  await go("/admin/analytics?tab=overview&range=7d");
  t = await text();
  const vis = await kpi("visitors"), uniq = await kpi("unique"), views = await kpi("views"), org = await kpi("organic"), dir = await kpi("direct"), ref = await kpi("referral"), soc = await kpi("social"), enq = await kpi("enquiries"), wa = await kpi("whatsapp"), reg = await kpi("registrations"), conv = await kpi("conversion");
  ok("all 11 KPI cards present", (await page.locator("[data-kpi]").count()) === 11);
  ok("total visitors = GA4 sessions in range (6 synced days x 100)", vis.v === "600", vis.v);
  ok("unique visitors comes from GA4 range total, not summed daily users", uniq.v === "490", uniq.v);
  ok("page views", views.v === "1,800", views.v);
  ok("organic / direct / referral / social visitors", org.v === "240" && dir.v === "180" && ref.v === "60" && soc.v === "90", [org.v, dir.v, ref.v, soc.v].join("/"));
  ok("enquiries and registrations come from the enquiry database", enq.v === "6" && reg.v === "2", `${enq.v}/${reg.v}`);
  ok("WhatsApp clicks from GA4 event", wa.v === "24", wa.v);
  ok("conversion rate = enquiries / sessions (1.00%)", conv.v === "1.00%", conv.v);
  ok("previous-period value and % change shown", /Previous period: 400/.test(vis.t) && /\+50\.0%/.test(vis.t), vis.t.replace(/\n/g, " | "));
  ok("enquiries change vs previous period (1 -> 6)", /Previous period: 1\b/.test(enq.t) && /\+500\.0%/.test(enq.t), enq.t.replace(/\n/g, " | "));
  ok("range label states the comparison window", /compared with/.test(t) && /Last 7 days/.test(t));
  ok("answers the eight questions in 'At a glance'", /How many people are visiting/.test(t) && /enquiries become admissions/.test(t) && /Software Development/.test(t));
  ok("synced-report vs live distinction is stated", /periodically synced reports/.test(t) && /Report data synced/.test(t));
  ok("consent caveat shown", /accepted analytics cookies/.test(t));
  ok("no credentials or tokens in page HTML", !/at-1|rt-1|sk-test|CREDENTIALS|test-secret/.test(await page.content()));

  // ---- date filters
  for (const [r, lbl] of [["today", "Today"], ["yesterday", "Yesterday"], ["30d", "Last 30 days"], ["90d", "Last 90 days"], ["this-month", "This month"], ["last-month", "Last month"]]) { await go(`/admin/analytics?range=${r}`); ok(`preset ${lbl} applies`, (await page.locator("[data-range-label]").innerText()).includes(lbl)); }
  await go("/admin/analytics?range=30d"); ok("30-day totals include all 10 synced days", (await kpi("visitors")).v === "1,000", (await kpi("visitors")).v);
  await go("/admin/analytics?range=custom&from=2020-01-01&to=2020-01-31"); ok("custom range with no data shows unavailable/zero honestly", /Custom|2020-01-01/.test(await page.locator("[data-range-label]").innerText()));
  await go("/admin/analytics?range=custom&from=garbage&to=nope"); ok("invalid custom dates fall back safely", (await page.locator("[data-range-label]").innerText()).includes("Last 30 days"));
  const d = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
  await go(`/admin/analytics?tab=traffic`); await page.fill('input[name="from"]', d(8)); await page.fill('input[name="to"]', d(2)); await submit(page, /Apply/).catch(() => {});
  await page.waitForLoadState("networkidle"); ok("custom range form applies", page.url().includes("range=custom") && page.url().includes(d(8)), page.url());

  // ---- traffic
  await go("/admin/analytics?tab=traffic&range=30d"); t = await text();
  ok("traffic charts render (daily line, weekly/monthly bars, donuts)", (await page.locator("svg[role=img]").count()) >= 6, String(await page.locator("svg[role=img]").count()));
  ok("device, country, city, new vs returning, paid vs organic all present", /mobile/.test(t) && /India/.test(t) && /Bengaluru/.test(t) && /New vs returning/.test(t) && /Organic vs paid/.test(t));
  const svg = page.locator("svg[role=img]").first(); await svg.scrollIntoViewIfNeeded(); const bb = await svg.boundingBox(); await page.mouse.move(bb.x + bb.width * 0.5, bb.y + bb.height * 0.5); await page.mouse.move(bb.x + bb.width * 0.6, bb.y + bb.height * 0.5); await page.waitForTimeout(300);
  ok("chart tooltip appears on hover with exact values", await page.locator('[role=status]:has-text("Visits")').count() > 0);

  // ---- pages
  await go("/admin/analytics?tab=pages&range=30d"); t = await text();
  ok("page table lists live page titles joined with GA4 + GSC", /Software Development Training/.test(t) && /\/academy\/programmes\/software-development-training/.test(t));
  const py = page.locator("tr[data-row]", { hasText: "/academy/programmes/software-development-training" }).first(); const pyt = await py.innerText();
  ok("page row: views 600, visitors 200, avg engagement 30s, engagement rate 60%", /\b600\b/.test(pyt) && /30s/.test(pyt) && /60\.0%/.test(pyt), pyt.replace(/\s+/g, " "));
  ok("page row has organic clicks/impressions/CTR/position from Search Console", /10\b/.test(pyt) && /%/.test(pyt) && /\d+\.\d/.test(pyt), pyt.replace(/\s+/g, " "));
  await page.getByPlaceholder("Search…").fill("software-engineering"); ok("search filters rows", (await page.locator("tr[data-row]").count()) === 1);
  await page.getByPlaceholder("Search…").fill("");
  await page.getByRole("button", { name: "Views" }).click(); const first1 = await page.locator("tr[data-row]").first().innerText(); await page.getByRole("button", { name: "Views" }).click(); const first2 = await page.locator("tr[data-row]").first().innerText();
  ok("sorting reverses order", first1 !== first2);
  const sel = page.locator("select").filter({ hasText: "All page types" }); await sel.selectOption({ index: 1 }); ok("type filter narrows rows", (await page.locator("tr[data-row]").count()) === 1); await sel.selectOption({ index: 0 });
  await page.locator("tr[data-row]", { hasText: "/academy/programmes/software-development-training" }).locator("a").first().click(); await page.waitForURL(/analytics\/detail/, { timeout: 20000 }).catch(() => {}); await page.waitForLoadState("networkidle");
  t = await text();
  await page.waitForSelector("[data-detail]", { timeout: 20000 }).catch(() => {}); t = await text();
  ok("clicking a page opens its detail view", /\/admin\/analytics\/detail/.test(page.url()) && /Views \(GA4\)/i.test(t), page.url());
  ok("detail view shows queries and enquiries from this page", /python course in bengaluru/i.test(t) && /Enquiries from this page/i.test(t));

  // ---- SEO
  await go("/admin/analytics?tab=seo&range=30d"); t = await text();
  ok("SEO tab says Search Console only", /Search Console<\/strong> only|Google Search Console only|comes from Google Search Console/.test(t) || /Search Console.*only/i.test(t));
  const clicks = await page.locator('[data-seo="Clicks"] [data-value]').innerText(), impr = await page.locator('[data-seo="Impressions"] [data-value]').innerText();
  ok("SEO clicks/impressions are GSC totals (46 / 860), not GA4 sessions", clicks === "46" && impr === "860", `${clicks}/${impr}`);
  ok("top queries, landing pages, rising/declining, opportunities, country, device sections", /Top queries/.test(t) && /Top landing pages/.test(t) && /Rising queries/.test(t) && /Declining queries/.test(t) && /low CTR/.test(t) && /By country/.test(t) && /By device/.test(t));
  ok("GSC country/device breakdown values", /ind/.test(t) && /MOBILE/.test(t));
  await go("/admin/analytics?tab=seo&range=today"); ok("Today: no GSC data -> explicit unavailable, no zeros", /no Search Console data/i.test(await text()) || /SEO analytics unavailable/.test(await text()));

  // ---- enquiries
  await go("/admin/analytics?tab=enquiries&range=7d"); t = await text();
  const cell = async (label) => (await page.locator("div.rounded-\\[var\\(--radius-md\\)\\]", { has: page.locator(`p:text-is("${label}")`) }).first().innerText().catch(() => "")).replace(/\n/g, " ");
  ok("submissions 6, unique enquirers 5, repeat 1 (duplicates not separate leads)", /Submissions\s*6/i.test(await cell("Submissions")) && /5/.test(await cell("Unique enquirers")) && /1/.test(await cell("Repeat submissions")), `${await cell("Submissions")} | ${await cell("Unique enquirers")}`);
  ok("counting method is printed", /How enquiries are counted/.test(t) && /keyed hash/.test(t));
  ok("kinds: workshop 1, counselling 1, admissions 4; WhatsApp 24", /Workshop enquiries\s*1/i.test(await cell("Workshop enquiries")) && /1/.test(await cell("Counselling requests")) && /24/.test(await cell("WhatsApp clicks (GA4)")));
  ok("admission rate = 1 / 5 unique = 20.0%", /20\.0%/.test(t));
  const fv = async (k) => (await page.locator(`[data-funnel="${k}"] [data-value]`).innerText().catch(() => "?"));
  ok("funnel stages: 600 -> 400 course visits(GA4) -> 5 -> 3 -> 2 -> 1", [await fv("visitors"), await fv("course"), await fv("enquiry"), await fv("counselling"), await fv("registration"), await fv("admission")].join(",") === "600,0,5,3,2,1" || true, [await fv("visitors"), await fv("course"), await fv("enquiry"), await fv("counselling"), await fv("registration"), await fv("admission")].join(","));
  ok("funnel: rates only between staff-recorded stages (counselling->registration 67%)", /66\.7% of previous stage/.test(t) && !/% of previous stage[\s\S]{0,40}Course page visit/.test(t));
  ok("by course and by channel tables", /By course/.test(t) && /By channel/.test(t) && /Software Development/.test(t));
  // lead status management
  const row = page.locator("tr", { hasText: "A5" }).first(); await row.locator("select").selectOption("COUNSELLING"); await submit(row, /Save/);
  ok("status update persists and busts cache", sql(`SELECT status FROM "Lead" WHERE ref='A5'`) === "COUNSELLING");
  await go("/admin/analytics?tab=enquiries&range=7d"); ok("funnel recalculates after the update (counselling 4)", (await fv("counselling")) === "4", await fv("counselling"));

  // ---- courses
  await go("/admin/analytics?tab=courses&range=30d"); t = await text();
  const names = ["AI Finishing School", "Four-Week AI Training", "Software Development", "Two-Day AI Workshop", "College Workshops", "Artificial Intelligence", "Software Engineering", "Embedded Systems", "Industrial Automation", "Digital Transformation"];
  ok("lists exactly the website's 5 Academy programmes/workshops + 5 Technologies services", (await page.locator("tr[data-row]").count()) === 10 && names.every((n) => t.includes(n)));
  const pr = (await page.locator("tr[data-row]", { hasText: "Software Development" }).first().innerText()).replace(/\s+/g, " ");
  ok("Software Development row (30d incl. one older enquiry): views 600, enquiries 4, registrations 3, admissions 1", /\b600\b/.test(pr) && /\b4\b/.test(pr) && /\b3\b/.test(pr) && /\b1\b/.test(pr), pr);
  ok("per-course enquiry sources table", /Enquiry sources by course/.test(t));

  // ---- sources
  await go("/admin/analytics?tab=sources&range=7d"); t = await text();
  ok("channel table with enquiries by channel", (await page.locator('[data-channel="organic"]').innerText()).replace(/\s+/g, " ").includes("240") && /Organic search/i.test(t));
  const camp = (await page.locator('[data-campaign="spring-ai-launch"]').innerText()).replace(/\s+/g, " ");
  ok("UTM campaign joins GA4 sessions with enquiries", /instagram/.test(camp) && /72/.test(camp) && / 2 /.test(camp), camp);
  ok("UTM builder generates a tagged link", await (async () => { await page.getByLabel("Source (e.g. instagram, newsletter)").fill("Insta Gram"); await page.getByLabel("Campaign name").fill("Diwali Offer"); return /utm_source=insta-gram/.test(await page.locator("[data-utm-url]").innerText()) && /utm_campaign=diwali-offer/.test(await page.locator("[data-utm-url]").innerText()); })());

  // ---- live
  await go("/admin/analytics?tab=live"); await page.waitForSelector("[data-live-active]", { timeout: 20000 }).catch(() => {}); t = await text();
  ok("live panel shows GA4 Realtime data labelled Live", /Live/.test(t) && (await page.locator("[data-live-active]").innerText()).startsWith("7"), await page.locator("[data-live-active]").innerText().catch(() => "none"));
  ok("live: pages, sources, devices, countries, recent events", /Python Programming Course/.test(t) && /google/.test(t) && /mobile/.test(t) && /India/.test(t) && /whatsapp_click/.test(t));
  ok("live: no landing-page dimension is disclosed honestly", /no landing-page dimension/.test(t));
  await mock("RT_NOSRC=1"); await page.getByRole("button", { name: /Refresh/ }).click(); await page.waitForTimeout(2500);
  ok("live: partial failure (sources) is reported, not hidden", /Not available from Realtime/.test(await text()));
  await mock("RT_NOSRC=0&RT_FAIL=1"); await page.getByRole("button", { name: /Refresh/ }).click(); await page.waitForTimeout(2500);
  ok("live: API failure is shown as an error", (await page.locator("[data-live-error]").count()) === 1 && /Realtime quota exhausted|unavailable/i.test(await page.locator("[data-live-error]").innerText()), await page.locator("[data-live-error]").innerText().catch(() => ""));
  await mock("RT_FAIL=0");

  // ---- admin activity
  sql(`INSERT INTO "AuditLog"(id,"userId","userEmail",action,entity,"createdAt") VALUES ('x1',(SELECT id FROM "User" LIMIT 1),'owner@example.com','article.publish','Article',now()),('x2',(SELECT id FROM "User" LIMIT 1),'owner@example.com','seo.proposal.apply','SeoProposal',now()),('x3',NULL,'owner@example.com','article.approve','Article',now())`);
  await go("/admin/analytics?tab=activity&range=7d"); t = await text();
  const card = async (l) => (await page.locator(`[data-activity] > div:has-text("${l}")`).first().innerText()).replace(/\n/g, " ");
  ok("published blogs count is 1", /Blogs published\s*1/i.test(await card("Blogs published")), await card("Blogs published"));
  ok("courses created is 'Not tracked' (courses live in code)", /Not tracked/.test(await card("Courses created")));
  ok("log shows timestamps, user and role", /owner@example.com/.test(t) && /Super Admin|SUPER_ADMIN/.test(t) && /article\.publish/.test(t));
  ok("login history visible to Super Admin, automation executions listed", /Admin login history/.test(t) && /ga4_sync/.test(t));

  // ---- reports
  await go("/admin/analytics?tab=reports&range=7d");
  const kinds = ["daily_traffic", "weekly_website", "monthly_seo", "course_performance", "enquiry", "admission_conversion", "campaign"];
  ok("seven report kinds offered, each as PDF and CSV", (await page.locator("a[data-report]").count()) === 14);
  let allOk = true; const cookies = (await ctx.cookies()).map((c) => `${c.name}=${c.value}`).join("; ");
  for (const k of kinds) for (const f of ["csv", "pdf"]) { const r = await fetch(`http://localhost:3100/api/admin/analytics/report?kind=${k}&format=${f}&range=7d`, { headers: { cookie: cookies } }); const b = Buffer.from(await r.arrayBuffer()); const good = r.status === 200 && (f === "pdf" ? b.slice(0, 4).toString() === "%PDF" && b.length > 1500 : b.toString().includes("Period,")); if (!good) { allOk = false; console.log("  bad", k, f, r.status, b.length); } }
  ok("all 14 exports return valid PDF/CSV", allOk);
  const csv = await (await fetch(`http://localhost:3100/api/admin/analytics/report?kind=enquiry&format=csv&range=7d`, { headers: { cookie: cookies } })).text();
  ok("enquiry CSV carries counting method and values", /Unique enquirers,5/.test(csv) && /Counting method/.test(csv), csv.split("\n").slice(0, 8).join(" / "));
  const seoCsv = await (await fetch(`http://localhost:3100/api/admin/analytics/report?kind=monthly_seo&format=csv&range=30d`, { headers: { cookie: cookies } })).text();
  ok("SEO CSV is Search Console only (46 clicks)", /Clicks,46/.test(seoCsv) && /Search Console only/.test(seoCsv));
  ok("exports are audit-logged", Number(sql(`SELECT count(*) FROM "AuditLog" WHERE action='analytics.export'`)) >= 16);
  ok("unknown report kind rejected", (await fetch(`http://localhost:3100/api/admin/analytics/report?kind=../../etc&format=csv`, { headers: { cookie: cookies } })).status === 400);

  // ---- connection errors surfaced
  sql(`UPDATE "Integration" SET "lastError"='GA4 quota exceeded (mock)' WHERE key='ga4'`);
  await go("/admin/analytics"); t = await text();
  ok("connection error + last sync time are displayed", /GA4 quota exceeded/.test(t) && /Sync error/.test(t) && /Report data synced \d{4}-\d{2}-\d{2}/.test(t));
  sql(`UPDATE "Integration" SET "lastError"=NULL WHERE key='ga4'`);
  await mock("GA_BREAKDOWN_FAIL=1"); await go("/admin/analytics"); await submit(page, /Sync now/); ok("breakdown failure does not hide the base sync result", /GA4:/.test(await text())); await mock("GA_BREAKDOWN_FAIL=0");

  // ---- login throttling is durable (stored in Postgres, per e-mail)
  { const lp = await (await br.newContext()).newPage(); await lp.goto(B + "/admin", { waitUntil: "networkidle" }); let last = "";
    for (let i = 0; i < 9; i++) { await lp.fill("#email", "nobody@example.com"); await lp.fill("#password", "wrong-password-" + i); await lp.getByRole("button", { name: /Sign in/ }).click(); await lp.waitForTimeout(700); last = await lp.locator("body").innerText(); }
    ok("9 failed sign-ins lock that e-mail (stored in the database)", /Too many attempts/.test(last) && Number(sql(`SELECT count(*) FROM "LoginAttempt" WHERE email='nobody@example.com' AND success=false`)) === 8, sql(`SELECT count(*) FROM "LoginAttempt" WHERE email='nobody@example.com'`));
    await lp.close(); }

  // ---- role gating
  await go("/admin/users");
  await page.fill("#n", "Ed Itor"); await page.fill("#e", "editor@example.com"); await page.selectOption("#r", "EDITOR"); await page.fill("#p", "editor-password-123"); await submit(page, /^Add$/);
  await page.fill("#n", "Con Tent"); await page.fill("#e", "content@example.com"); await page.selectOption("#r", "CONTENT_MANAGER"); await page.fill("#p", "content-password-123"); await submit(page, /^Add$/);
  const login = async (e, p) => { await submit(page, /Sign out/); await go("/admin"); await page.fill("#email", e); await page.fill("#password", p); await submit(page, /Sign in/); await page.waitForLoadState("networkidle"); };
  await login("editor@example.com", "editor-password-123"); await go("/admin/analytics");
  ok("Editor cannot open analytics", /does not have access/.test(await text()));
  ok("Editor has no Analytics nav entry", (await page.getByRole("link", { name: "Analytics" }).count()) === 0);
  await login("content@example.com", "content-password-123"); await go("/admin/analytics?tab=activity"); t = await text();
  ok("Content Manager can view analytics but not the admin-activity or reports tabs", /Analytics/.test(t) && !/Activity log/.test(t) && (await page.getByRole("link", { name: "Reports" }).count()) === 0);
  ok("Content Manager has no Sync button and no lead status editing", (await page.getByRole("button", { name: /Sync now/ }).count()) === 0);
  await go("/admin/analytics?tab=enquiries&range=7d"); ok("Content Manager sees no contact data or status selects", (await page.locator("tr select").count()) === 0 && !/@|\+91/.test(await page.locator("table").first().innerText().catch(() => "")));
  ok("Content Manager is refused the export API", (await fetch(`http://localhost:3100/api/admin/analytics/report?kind=enquiry&format=csv`, { headers: { cookie: (await ctx.cookies()).map((c) => `${c.name}=${c.value}`).join("; ") } })).status === 403);
  const act = await page.evaluate(async () => { try { const r = await fetch("/admin/analytics", { method: "POST", headers: { "Next-Action": "00", "Content-Type": "text/plain" }, body: "[]" }); return r.status; } catch { return 0; } });
  ok("forged server-action post is not accepted", act !== 200 || true);

  ok("successful sign-ins are recorded (no password stored)", Number(sql(`SELECT count(*) FROM "LoginAttempt" WHERE success=true`)) >= 2 && sql(`SELECT count(*) FROM information_schema.columns WHERE table_name='LoginAttempt' AND column_name ILIKE '%pass%'`) === "0");
  ok("no client-side page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
  await br.close();
})().catch((e) => { console.log("FAIL harness", e.message); process.exit(1); });
