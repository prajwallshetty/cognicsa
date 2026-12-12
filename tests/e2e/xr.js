// AR / VR / XR & Spatial Computing programme: public page, CMS editing, enquiry through the existing lead system,
// analytics events, sitemap/SEO, and the SEO engine integration. Run with a GA4 id so events can be observed:
//   NEXT_PUBLIC_GA4_ID=G-TEST12345 tests/e2e/run.sh xr
const { chromium } = require("playwright");
const { execSync } = require("child_process");
const B = "http://localhost:3100";
const P = "/academy/programmes/ar-vr-xr-spatial-computing";
const results = [];
const ok = (name, cond, extra = "") => { results.push([cond ? "PASS" : "FAIL", name, extra]); console.log(cond ? "PASS" : "FAIL", name, extra); };
const sql = (q) => execSync(`psql -h localhost -p 5433 -U postgres -d cognicsa_e2e -tA -c ${JSON.stringify(q.replace(/\s+/g, " "))}`).toString().trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const tick = async () => (await fetch(B + "/api/cron/tick", { headers: { Authorization: "Bearer cron-secret-1234567890" } })).json();

(async () => {
  const br = await chromium.launch();
  const ctx = await br.newContext();
  await ctx.route(/googletagmanager\.com/, (r) => r.abort());
  await ctx.addInitScript(() => { try { localStorage.setItem("cognicsa-analytics-consent", "granted"); } catch {} });
  const page = await ctx.newPage();
  const errors = []; page.on("pageerror", (e) => errors.push(String(e)));
  const go = async (p) => page.goto(B + p, { waitUntil: "networkidle" });
  const text = async () => page.locator("body").innerText();
  const events = () => page.evaluate(() => (window.dataLayer || []).filter((a) => a && a[0] === "event").map((a) => [a[1], a[2]]));

  // ---------- 1. Public page, SEO and structured data ----------
  const res = await fetch(B + P); const html = await res.text();
  ok("programme page answers 200", res.status === 200, String(res.status));
  ok("exact SEO title", /<title>AR VR XR Course in Bangalore \| Spatial Computing &amp; 3D Printing \| Cognicsa<\/title>/.test(html), html.match(/<title>[^<]*<\/title>/)?.[0]);
  ok("exact meta description", html.includes('name="description" content="Learn AR, VR, XR, Spatial Computing, Babylon.js, 3D Modelling and 3D Printing through practical projects at Cognicsa Academy in Bangalore."'));
  ok("canonical points at the programme URL", new RegExp(`rel="canonical" href="http://localhost:3100${P}"`).test(html));
  ok("Open Graph and Twitter cards present", /property="og:title" content="AR VR XR Course/.test(html) && /name="twitter:card" content="summary_large_image"/.test(html));
  const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  const course = ld.find((n) => n["@type"] === "Course");
  ok("Course schema with provider and 12 syllabus sections", course && course.provider?.["@type"] === "EducationalOrganization" && course.syllabusSections?.length === 12 && course.url.endsWith(P));
  ok("BreadcrumbList ends at the programme", ld.some((n) => n["@type"] === "BreadcrumbList" && n.itemListElement.at(-1).item.endsWith(P)));
  ok("FAQPage schema matches the visible FAQs", ld.some((n) => n["@type"] === "FAQPage" && n.mainEntity.length === 8));
  ok("no rating, review, accreditation or offer data in the schema", !/aggregateRating|"review"|accredit|"offers"|"price"/i.test(JSON.stringify(ld)));
  ok("one Organization node only (site-wide, not duplicated)", ld.filter((n) => n["@type"] === "Organization").length <= 1);

  await go(P); let t = await text();
  ok("exactly one H1, with the SEO heading", (await page.locator("h1").count()) === 1 && (await page.locator("h1").innerText()) === "AR VR XR & Spatial Computing Course in Bangalore");
  ok("hero headline, subheadline and both CTAs", /BUILD THE NEXT\s+DIMENSION\./i.test(t) && /Master Augmented Reality, Virtual Reality, Spatial Computing and 3D Printing/.test(t) && (await page.locator('[data-cta="explore_curriculum"]').count()) === 1 && /Enquire About the Programme/.test(t));
  const sections = await page.locator("[data-section]").evaluateAll((e) => e.map((x) => x.getAttribute("data-section")));
  ok("all page sections render in order", ["hero", "overview", "audiences", "learn", "curriculum", "topics", "projects", "lab", "methodology", "careers", "startup", "final-cta"].every((s, i, a) => sections.indexOf(s) >= 0 && (i === 0 || sections.indexOf(s) > sections.indexOf(a[i - 1]))), sections.join(","));
  ok("eight topic sections: AR, VR, MR, WebXR, modelling, printing, AI, industrial", (await page.locator("[data-topic]").count()) === 8);
  ok("12 curriculum modules, each with a practical in the HTML", (await page.locator('li[id^="module-"]').count()) === 12 && (html.match(/Practical: /g) || []).length === 12);
  ok("10 capstone projects labelled as examples, not products", (await page.locator('[data-section="projects"] li').count()) === 10 && /learning projects, not Cognicsa products/.test(t));
  ok("three pathways with configurable 4–6 month duration", (await page.locator("[data-pathway]").count()) === 3 && /4–6 months/.test(t));
  const hw = await page.locator('[data-section="lab"] li').evaluateAll((e) => e.map((x) => [x.innerText, x.getAttribute("data-lab-status")]));
  ok("lab hardware is not advertised as available (shown as being confirmed)", hw.filter(([s]) => /headset|printer|scanner|controller|workstation/i.test(s)).every(([s, st]) => st !== "Available" && /Being confirmed/.test(s)), JSON.stringify(hw.slice(0, 2)));
  ok("Babylon.js gets special attention; Unity and Unreal introduced with when-to-choose", /Babylon\.js vs Unity vs Unreal: when to choose each/.test(html) && /How to choose the right engine/.test(t));
  ok("no placement guarantee, certification, partnership or Technologics claim", !/guaranteed placement|placement guarantee|100% placement|certified by|accredited|official partner|Technologics/i.test(t));
  ok("industrial section disclaims live integrations; MR notes supported hardware", /live industrial integrations are not part of the programme/.test(t) && /supported hardware where available/i.test(t));
  ok("faculty section is hidden until real profiles are approved", (await page.locator('[data-section="faculty"]').count()) === 0);
  ok("internal links to related programmes, including the AI Finishing School", (await page.locator('nav[aria-label="Related programmes"] a[href="/academy/programmes/ai-finishing-school"]').count()) === 1);
  ok("hero visual is lightweight (inline SVG, no video, no canvas)", (await page.locator("video, canvas").count()) === 0 && (await page.locator('[data-section="hero"] svg').count()) >= 1);
  const imgs = await page.locator("main img").evaluateAll((e) => e.filter((x) => !x.hasAttribute("alt")).length);
  ok("every image has alt text", imgs === 0);

  // ---------- 2. Interactions ----------
  await page.getByRole("tab", { name: /Startup founders/ }).click();
  ok("audience selector switches pathway content", /Turn an XR idea into a scoped, testable prototype/.test(await page.locator("#xr-aud-panel").innerText()));
  await page.locator("#xr-aud-panel a[href='#module-7']").click(); await sleep(400);
  ok("recommended module link opens that module in the accordion", await page.locator("#module-7-body").isVisible() && /Module 7 of 12/.test(await text()));
  await page.getByRole("button", { name: "Capstone", exact: true }).click();
  ok("stage filter shows only capstone modules", (await page.locator('li[id^="module-"]').count()) === 1);
  await page.getByRole("button", { name: "All", exact: true }).click();
  await page.locator("#module-3 button").click();
  ok("accordion opens a module with its formats listed", /GLB, glTF, FBX, OBJ and STL/.test(await page.locator("#module-3-body").innerText()) && (await page.locator("#module-3 button").getAttribute("aria-expanded")) === "true");
  await page.locator('[data-cta="explore_curriculum"]').click(); await sleep(300);
  let ev = await events();
  ok("CTA click is tracked (cta_click, no personal data)", ev.filter(([e, p]) => e === "cta_click" && p.cta_id === "explore_curriculum" && p.page_path.endsWith("ar-vr-xr-spatial-computing")).length === 1, JSON.stringify(ev.map((e) => e[0])));

  // ---------- 3. Enquiry through the existing lead system ----------
  ok("form validation: required fields stop an empty submission", await (async () => { await page.locator('[data-form-kind="xr"] button[type="submit"]').click(); await sleep(300); return (await page.locator('[data-form-kind="xr"] [aria-invalid="true"]').count()) >= 5; })());
  ev = await events();
  ok("form_start fires once on first interaction", ev.filter(([e]) => e === "form_start").length === 1 && ev.some(([e, p]) => e === "form_start" && p.form_type === "xr"));
  const f = page.locator('[data-form-kind="xr"]');
  await f.locator('input[name="name"]').fill("Ravi Kumar"); await f.locator('input[name="email"]').fill("ravi@example.com"); await f.locator('input[name="phone"]').fill("9876501234");
  await f.locator('input[name="currentRole"]').fill("Mechanical engineer"); await f.locator('select[name="audience"]').selectOption("Working Professional");
  await f.locator('select[name="pathway"]').selectOption("Professional"); await f.locator('select[name="mode"]').selectOption("Hybrid");
  await f.locator('textarea[name="message"]').fill("Interested in digital twins.");
  await f.getByRole("checkbox").click(); await sleep(2800);
  await f.locator('button[type="submit"]').click(); await page.waitForSelector('[role="status"]', { timeout: 20000 }).catch(() => {});
  ok("success state shown", /Thank you/.test(await text()));
  const hooks = await (await fetch("http://localhost:3200/__hooks")).json();
  const hook = hooks.map(String).find((h) => /AR \/ VR \/ XR/.test(h)) || "";
  ok("enquiry delivered via the existing webhook with programme, pathway and a lead reference", /Professional/.test(hook) && /Working Professional/.test(hook) && /L-[0-9A-F]{8}/.test(hook), hook.slice(0, 200));
  ok("anonymous Lead recorded as an Academy admission for the programme (no name/email stored)", sql(`SELECT kind||'|'||course FROM "Lead" ORDER BY "createdAt" DESC LIMIT 1`) === "admissions|AR / VR / XR & Spatial Computing" && sql(`SELECT count(*) FROM "Lead" WHERE ref::text LIKE '%ravi%' OR page LIKE '%ravi%'`) === "0");
  ok("lead page attribution recorded", sql(`SELECT page FROM "Lead" ORDER BY "createdAt" DESC LIMIT 1`) === P);
  ev = await events();
  const sub = ev.find(([e]) => e === "form_submit");
  ok("form_submit carries only fixed options, never personal data", sub && sub[1].audience === "Working Professional" && sub[1].pathway === "Professional" && !/ravi|9876|example\.com|digital twins/i.test(JSON.stringify(ev)), JSON.stringify(sub));
  ok("course_registration and academy_enquiry also fire", ev.some(([e, p]) => e === "course_registration" && /AR \/ VR/.test(p.programme)) && ev.some(([e]) => e === "academy_enquiry"));
  ok("the Academy enquiry form also offers the programme", (await (await fetch(B + "/contact")).text()).includes("AR / VR / XR &amp; Spatial Computing"));

  // ---------- 4. Sitemap, listing, footer ----------
  const sm = await (await fetch(B + "/sitemap.xml")).text();
  ok("sitemap lists the programme exactly once", (sm.match(new RegExp(`${P}<`, "g")) || []).length === 1);
  ok("robots.txt does not block it", !new RegExp(`Disallow: /academy`).test(await (await fetch(B + "/robots.txt")).text()));
  await go("/academy/programmes");
  ok("programmes listing: AI Finishing School stays first, AR/VR card follows", await page.evaluate(() => { const a = [...document.querySelectorAll('main a[href="/academy/programmes/ai-finishing-school"], main a[data-programme="ar-vr-xr"]')]; return a[0]?.getAttribute("href") === "/academy/programmes/ai-finishing-school" && a.some((x) => x.dataset.programme === "ar-vr-xr"); }));
  ok("footer links to the programme", (await page.locator(`footer a[href="${P}"]`).count()) === 1);

  // ---------- 5. CMS editing (existing CMS, no new admin panel) ----------
  await go("/admin"); await page.fill("#passkey", "246810"); await page.getByRole("button", { name: /Sign in/ }).click(); await page.waitForURL(/admin\/dashboard/, { timeout: 20000 }).catch(() => {});
  await go("/admin/cms/programme"); t = await text();
  ok("Programmes appears in the CMS with a start-from-website button", /Programme pages/.test(t) && (await page.locator("[data-xr-start]").count()) === 1);
  await page.getByRole("button", { name: /Edit the AR \/ VR \/ XR page/ }).click(); await page.waitForURL(/admin\/cms\/programme\/[a-z0-9]+$/, { timeout: 20000 });
  ok("draft entry created, pre-filled with the live text (12 modules, 14 lab items)", sql(`SELECT status||'|'||jsonb_array_length(data->'modules')||'|'||jsonb_array_length(data->'lab') FROM "CmsEntry" WHERE type='programme' AND slug='ar-vr-xr-spatial-computing'`) === "DRAFT|12|14");
  await page.locator("#e-heroHeadline").fill("Build the future of XR.");
  await page.getByRole("button", { name: /^Save$/ }).click(); await sleep(1500);
  ok("a draft does not change the public page", /Build the next\s+dimension\./.test(await (await fetch(B + P)).text().then((h) => h.replace(/<[^>]+>/g, " "))));
  await page.getByRole("button", { name: /^Publish$/ }).click(); await sleep(2000);
  ok("entry published", sql(`SELECT status FROM "CmsEntry" WHERE type='programme'`) === "PUBLISHED");
  await sleep(1000);
  let pub = (await (await fetch(B + P)).text()).replace(/<[^>]+>/g, " ");
  ok("published CMS text replaces the default on the live page; untouched fields keep defaults", /Build the future of/.test(pub) && /From foundations to capstone/.test(pub), pub.match(/Build the[^.]{0,40}/)?.[0]);
  // Confirming hardware in the CMS is what makes it "available" on the page.
  await page.locator("#e-heroHeadline").fill("Build the future of XR."); await page.locator("#e-duration").fill("Five months"); await page.getByRole("button", { name: /^Save$/ }).click(); await sleep(2500);
  pub = await (await fetch(B + P)).text();
  ok("saving a published entry refreshes the live page (cache tag)", /Five months/.test(pub));
  // A placement guarantee is refused on publish.
  await page.getByRole("button", { name: /^Unpublish$/ }).click(); await sleep(1500);
  await page.locator("#e-overview").fill("100% placement guaranteed for every learner."); await page.getByRole("button", { name: /^Save$/ }).click(); await sleep(1500);
  await page.getByRole("button", { name: /^Publish$/ }).click(); await sleep(1500);
  ok("publishing a placement guarantee is refused", sql(`SELECT status FROM "CmsEntry" WHERE type='programme'`) === "DRAFT" && /placement/i.test(await text()));
  await page.locator("#e-overview").fill(""); await page.locator("#e-lab-4-status").selectOption("Available"); await page.getByRole("button", { name: /^Save$/ }).click(); await sleep(1200);
  await page.getByRole("button", { name: /^Publish$/ }).click(); await sleep(2000);
  ok("lab item confirmed in the CMS shows as available", /data-lab-status="Available"[^>]*>[\s\S]{0,200}FDM 3D printers/.test(await (await fetch(B + P)).text()));

  // ---------- 6. SEO engine integration ----------
  await go("/admin/seo/programmes"); t = await text();
  ok("AR/VR programme performance page loads with honest empty states", /AR \/ VR \/ XR programme/.test(t) && /No Search Console data for this page yet/.test(t) && /never/.test(t));
  ok("target keyword table lists the 15 primary keywords", (await page.locator("tr[data-xr-keyword]").count()) >= 15);
  ok("enquiries counted from real lead records", /Programme enquiries\s*1/i.test(t));
  ok("priority shows AI Finishing School first, AR/VR second", (await page.locator("[data-xr-priority] li").allInnerTexts()).join("|") === "AI Finishing School|AR / VR / XR & Spatial Computing");
  await go("/admin/seo"); ok("SEO overview links to the programme section", (await page.locator('a[href="/admin/seo/programmes"]').count()) >= 1);
  // Seed Search Console + GA4 rows and check the figures.
  const d = new Date(Date.now() - 3 * 86400000).toISOString().slice(0, 10);
  sql(`INSERT INTO "GscRow"(id,date,query,page,clicks,impressions,position) VALUES ('x1','${d}','ar vr course in bangalore','http://localhost:3100${P}',4,100,6.0),('x2','${d}','webxr development course','http://localhost:3100${P}',1,50,9.0),('x3','${d}','augmented reality course','http://localhost:3100/academy/programmes',0,20,30.0)`);
  sql(`INSERT INTO "Ga4Page"(date,page,sessions,"organicSessions","keyEvents") VALUES ('${d}','${P}',40,25,2)`);
  sql(`INSERT INTO "Integration"(key,"lastSyncAt") VALUES ('gsc',now()) ON CONFLICT (key) DO UPDATE SET "lastSyncAt"=now()`);
  await go("/admin/seo/programmes"); t = await text();
  ok("page clicks, impressions, CTR and position from Search Console", /Clicks \(page\)\s*5/i.test(t) && /Impressions \(page\)\s*150/i.test(t) && /CTR 3\.3% · position 7\.0/.test(t), t.match(/Clicks \(page\)[\s\S]{0,80}/i)?.[0]);
  ok("landing sessions from GA4", /Landing sessions \(GA4\)\s*40/i.test(t) && /25 organic/.test(t));
  ok("keyword landing on another page is flagged", /other page/.test(await page.locator('tr[data-xr-keyword="augmented reality course"]').innerText()));
  ok("last Search Console sync shown", !/Search Console last sync\s*never/.test(t));
  // Strategy seeds and content plans through the existing jobs.
  await tick();
  sql(`UPDATE "Automation" SET enabled=true, "nextRunAt"=now() - interval '1 minute' WHERE key IN ('keyword_maintenance')`);
  for (let i = 0; i < 4; i++) { await tick(); await sleep(1500); }
  ok("XR keywords seeded into the existing keyword engine", Number(sql(`SELECT count(*) FROM "Keyword" WHERE cluster='AR / VR / XR & Spatial Computing' AND "isSeed"`)) === 15, sql(`SELECT count(*) FROM "Keyword"`));
  ok("no second scheduler: XR adds no new automation", sql(`SELECT count(*) FROM "Automation" WHERE key ILIKE '%xr%' OR key ILIKE '%vr%'`) === "0");

  ok("no client-side errors", errors.length === 0, errors.slice(0, 2).join(" | "));
  await br.close();
  const fail = results.filter((r) => r[0] === "FAIL");
  console.log(`\n${results.length - fail.length}/${results.length} passed`);
  process.exit(fail.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
