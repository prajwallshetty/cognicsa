// Google visibility & brand authority upgrade: social profiles, Organization schema, indexing diagnostics, brand monitor,
// service coverage, social referrals, scheduled jobs. Google answers from tests/e2e/mock.js (a local stand-in): this proves
// the application's behaviour, not Google's.
const { chromium } = require("playwright");
const { execSync } = require("child_process");
const B = "http://localhost:3100";
const results = [];
const ok = (name, cond, extra = "") => { results.push([cond ? "PASS" : "FAIL", name, extra]); console.log(cond ? "PASS" : "FAIL", name, extra); };
const sql = (q) => execSync(`psql -h localhost -p 5433 -U postgres -d cognicsa_e2e -tA -c ${JSON.stringify(q.replace(/\s+/g, " "))}`).toString().trim();
const mock = (qs) => fetch(`http://localhost:3200/__set?${qs}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const LI = "https://www.linkedin.com/company/cognicsa", IG = "https://www.instagram.com/cognicsa/";

(async () => {
  const br = await chromium.launch(); const ctx = await br.newContext(); const page = await ctx.newPage();
  const errors = []; page.on("pageerror", (e) => errors.push(String(e)));
  const go = async (p) => page.goto(B + p, { waitUntil: "networkidle" });
  const text = async () => page.locator("body").innerText();
  const submit = async (scope, label, wait = 240000) => { await Promise.all([page.waitForResponse((r) => r.request().method() === "POST", { timeout: wait }), scope.getByRole("button", { name: label }).first().click()]); await page.waitForLoadState("networkidle"); await page.waitForTimeout(600); };
  const ld = async (path) => { const html = await (await fetch(B + path)).text(); return [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1])); };

  // ---------- 1. Social profiles and Organization schema (public site) ----------
  const home = await ld("/");
  const orgs = home.filter((n) => n["@type"] === "Organization");
  ok("exactly one Organization node on the homepage (no duplicate schema)", orgs.length === 1, `${orgs.length}`);
  const org = orgs[0] || {};
  ok("Organization sameAs lists exactly the two official profiles", JSON.stringify(org.sameAs) === JSON.stringify([LI, IG]), JSON.stringify(org.sameAs));
  ok("Organization has name, url, logo, description, email", org.name === "Cognicsa" && /^https?:\/\//.test(org.url) && /cognicsa-logo\.png$/.test(org.logo?.url || "") && org.description?.length > 40 && /@/.test(org.email || ""));
  ok("Organization telephone is the official number and contactPoint carries it", org.telephone === "+48729495004" && org.contactPoint?.[0]?.telephone === "+48729495004" && org.contactPoint?.[0]?.contactType === "customer service");
  ok("Organization serves India and Poland; addresses are city/country only (no street)", JSON.stringify(org.areaServed) === JSON.stringify(["IN", "PL"]) && org.address?.some((a) => a.addressLocality === "Warsaw" && a.addressCountry === "PL") && org.address?.every((a) => !a.streetAddress && !a.postalCode));
  ok("no LocalBusiness schema and no unverified X / YouTube profile is published", !JSON.stringify(home).includes("LocalBusiness") && !JSON.stringify(org.sameAs).match(/x\.com|twitter|youtube/));
  ok("WebSite node references the Organization by @id", home.some((n) => n["@type"] === "WebSite" && n.publisher?.["@id"] === org["@id"]));
  ok("service pages also declare India and Poland as the area served", JSON.stringify((await ld("/technologies/software-engineering")).find((n) => n["@type"] === "Service")?.areaServed) === JSON.stringify(["IN", "PL"]));

  await go("/");
  const footerLinks = await page.locator('footer a[data-social]').evaluateAll((a) => a.map((x) => [x.getAttribute("href"), x.getAttribute("target"), x.getAttribute("rel")]));
  ok("footer shows LinkedIn and Instagram with the exact URLs, opening safely in a new tab", footerLinks.length === 2 && footerLinks[0][0] === LI && footerLinks[1][0] === IG && footerLinks.every((l) => l[1] === "_blank" && /noopener/.test(l[2])), JSON.stringify(footerLinks));
  ok("footer shows the official phone number as a tel: link", (await page.locator('footer a[href="tel:+48729495004"]').count()) === 1);
  await go("/contact"); let t = await text();
  ok("contact page: social links, phone and both locations", (await page.locator(`main a[href="${LI}"]`).count()) === 1 && (await page.locator(`main a[href="${IG}"]`).count()) === 1 && (await page.locator('main a[href="tel:+48729495004"]').count()) === 1 && /Bengaluru, India · Warsaw, Poland/.test(t));
  ok("contact page invents no street address", (await page.locator("main address").count()) === 0);
  await go("/about"); t = await text();
  ok("about page: social links and honest India/Poland statement", (await page.locator(`main a[href="${LI}"]`).count()) === 1 && (await page.locator(`main a[href="${IG}"]`).count()) === 1 && /Bengaluru, India and Warsaw, Poland/.test(t) && !/Warsaw office|registered office|Warsaw clients/i.test(t));
  const meta = async (p) => (await (await fetch(B + p)).text()).match(/<meta name="description" content="([^"]*)"/)?.[1] || "";
  ok("about and contact meta descriptions name both locations", /Warsaw, Poland/.test(await meta("/about")) && /Warsaw, Poland/.test(await meta("/contact")));

  // ---------- 2. Admin, before Google is connected ----------
  const noAuth = await (await fetch(`${B}/admin/seo/visibility`)).text();
  ok("Visibility page requires sign-in (redirects to the login; none of its data is sent)", /NEXT_REDIRECT/.test(noAuth) && !/Brand search|Google indexing status|Outstanding indexing fixes/.test(noAuth));
  await go("/admin"); await page.fill("#passkey", "246810"); await submit(page, /Sign in/); await page.waitForURL(/admin\/dashboard/, { timeout: 15000 }).catch(() => {});
  await go("/admin/seo/visibility"); t = await text();
  ok("nav entry and page title present", /Visibility & brand/.test(t));
  ok("no Google connection: nothing is reported as indexed", (await page.locator("tr[data-page]").count()) === 0 && /Google Search Console property|not connected|Connect Google/i.test(t));
  ok("brand search shows an honest empty state, not zeros", (await page.locator("tr[data-brand-query]").count()) === 0 && /No query rows are stored yet|not connected/i.test(t));
  ok("social referrals unavailable (not zero) until GA4 has synced", /GA4 is not synced yet/.test(t) && (await page.locator('tr[data-network="linkedin"]').innerText()).includes("—"));
  ok("service table lists all 16 service areas", (await page.locator("tr[data-service]").count()) === 16);
  const cov = async (k) => (await page.locator(`tr[data-service="${k}"]`).innerText()).replace(/\s+/g, " ");
  ok("service coverage is derived from real pages: AI & software have their own page, ERP/CRM and SaaS do not claim one", /Own page/.test(await cov("ai")) && /Own page/.test(await cov("dt")) && !/Own page/.test(await cov("erpcrm")) && !/Own page/.test(await cov("saas")), `${(await cov("erpcrm")).slice(0, 120)}`);
  ok("service performance is unavailable (—), not invented, before any sync", /—/.test(await cov("ai")));
  ok("tagged social links offered, carrying only utm_source/medium/campaign", (await page.locator("[data-utm-links] code").allInnerTexts()).every((u) => /utm_source=(linkedin|instagram)&utm_medium=social&utm_campaign=profile-bio$/.test(u)));

  // ---------- 3. Host / sitemap / robots check ----------
  await submit(page, /Run check now/); t = await text();
  ok("host check ran and is dated", /Checked \d{4}-\d{2}-\d{2}/.test(t));
  ok("host check reads the sitemap (20 URLs) and the Sitemap line of robots.txt", /20 URL\(s\)/.test(t) && /robots\.txt names http:\/\/localhost:3100\/sitemap\.xml/.test(t));
  ok("host check outcome is explicit (clean, or a named problem with a fix)", (await page.locator("[data-host-ok]").count()) + (await page.locator("[data-host-problems]").count()) === 1);
  ok("host check result persisted", /indexing_host_check/.test(sql(`SELECT key FROM "Setting" WHERE key='indexing_host_check'`)));

  // ---------- 4. Connect Google, indexing diagnostics ----------
  const idx = async () => { const s = await page.locator("tr[data-page] td:nth-child(2)").allInnerTexts(); const n = (x) => s.filter((v) => v.trim() === x).length; return { indexed: n("Indexed"), not: n("Not indexed"), unchecked: n("Not checked") }; };
  await go("/admin/settings/integrations"); await page.getByRole("link", { name: /(Re)?connect Google/i }).click(); await page.waitForLoadState("networkidle");
  await page.selectOption("#gsc", "sc-domain:cognicsa.com"); await page.selectOption("#ga4", "properties/123456"); await submit(page, /Save properties/);
  await go("/admin/seo/visibility"); t = await text();
  ok("a property that does not contain the site's URLs is called out", (await page.locator("[data-outside-property]").count()) === 1 && /20 of 20 URLs are outside this property/.test(t));
  await submit(page, /Inspect now/); t = await text();
  ok("inspecting with a mismatched property is refused with the reason (never a silent success)", /None of the site's URLs .* is inside the selected Search Console property/.test(t), t.match(/None of the site[^\n]*/)?.[0]);
  ok("nothing was recorded as inspected", sql(`SELECT count(*) FROM "UrlInspection"`) === "0");

  sql(`UPDATE "Credential" SET meta = jsonb_set(meta::jsonb, '{gscSite}', '"http://localhost:3100/"') WHERE provider='google'`);
  await go("/admin/seo/visibility");
  ok("with a matching property the warning is gone and all 20 URLs are 'Not checked'", (await page.locator("[data-outside-property]").count()) === 0 && (await page.locator("tr[data-page]").count()) === 20 && (await idx()).unchecked === 20);
  await submit(page, /Inspect now/); t = await text();
  ok("first run asks Google about 15 URLs only (capped per run)", /Google answered for 15 URL/.test(t) && sql(`SELECT count(*) FROM "UrlInspection"`) === "15", t.match(/Google answered[^\n]*/)?.[0]);
  let c = await idx();
  ok("status comes from Google's verdict: PASS = indexed, the 'unknown' page is not", c.unchecked === 5 && c.not === 1 && c.indexed === 14, JSON.stringify(c));
  const emb = (await page.locator('tr[data-page="/technologies/embedded-systems"]').innerText()).replace(/\s+/g, " ");
  ok("an unindexed page shows Google's reason and a concrete corrective action", /URL is unknown to Google/.test(emb) && /not discovered this URL/.test(emb) && /Request indexing in Search Console/.test(emb), emb.slice(0, 200));
  ok("the unindexed page is in the hardware group; the group label is shown", /Hardware, IoT and embedded/.test(emb));
  const home1 = (await page.locator('tr[data-page="/"]').innerText()).replace(/\s+/g, " ");
  ok("an indexed page shows last crawl, crawl/indexing allowed, fetch state and sitemap discovery as reported by Google", /2026-12-01 08:30 UTC/.test(home1) && /yes \/ yes/.test(home1) && /SUCCESSFUL/.test(home1) && /https:\/\/cognicsa\.com\/sitemap\.xml/.test(home1), home1.slice(0, 240));
  ok("stored inspection keeps Google's sitemap and referring URLs", sql(`SELECT count(*) FROM "UrlInspection" WHERE "sitemaps" IS NOT NULL AND "referringUrls" IS NOT NULL`) === "15");
  await submit(page, /Inspect now/); c = await idx();
  ok("second run inspects only the 5 that had no answer; 20 answered, none re-asked", c.unchecked === 0 && sql(`SELECT count(*) FROM "UrlInspection"`) === "20", JSON.stringify(c));
  await submit(page, /Inspect now/); t = await text();
  ok("third run asks Google nothing (answers are fresh) and says so", /already has a recent answer/.test(t) && sql(`SELECT count(*) FROM "UrlInspection"`) === "20");
  await mock("INSPECT_QUOTA=1"); await page.check('input[name="force"]'); await submit(page, /Inspect now/); t = await text();
  ok("Google's quota error stops the run early with the reason, and nothing is fabricated", /Stopped early: .*quota/i.test(t) && sql(`SELECT count(*) FROM "UrlInspection"`) === "20", t.match(/Stopped early[^\n]*/)?.[0]);
  await mock("INSPECT_QUOTA=0");
  ok("outstanding fixes list the unindexed page with Google's reason", /\/technologies\/embedded-systems: URL is unknown to Google/.test(await text()) && (await page.locator("[data-fixes] li").count()) >= 1);

  // ---------- 5. Brand search (real stored Search Console rows) ----------
  sql(`INSERT INTO "GscRow"(id,date,query,page,clicks,impressions,position) VALUES
    ('v1',current_date-3,'cognicsa','http://localhost:3100/',5,40,2),
    ('v2',current_date-4,'cognicsa','http://localhost:3100/',3,60,4),
    ('v3',current_date-3,'cognicsa software','http://localhost:3100/technologies/software-engineering',1,20,6),
    ('v4',current_date-5,'cognicsa bengaluru','http://localhost:3100/',2,10,3),
    ('v5',current_date-3,'software company in warsaw','http://localhost:3100/about',0,200,25),
    ('v6',current_date-6,'python course in bengaluru','http://localhost:3100/academy',4,100,9),
    ('v7',current_date-40,'cognicsa','http://localhost:3100/',1,50,5)`);
  sql(`INSERT INTO "GscDaily"(date,clicks,impressions,ctr,position) VALUES (current_date-3,15,430,0.03,8),(current_date-4,3,60,0.05,4) ON CONFLICT DO NOTHING`);
  await go("/admin/seo/visibility"); t = await text();
  const bq = async (l) => (await page.locator(`tr[data-brand-query="${l}"]`).innerText()).replace(/\s+/g, " ");
  ok("brand row: exact 'Cognicsa' = 100 impressions, 8 clicks, CTR 8.0%, impression-weighted position 3.2", /Cognicsa 100 8 8\.0% 3\.2/.test(await bq("Cognicsa")), await bq("Cognicsa"));
  ok("previous period is shown from older stored rows", /50 impr · 1 clicks/.test(await bq("Cognicsa")));
  ok("'Cognicsa software' counted separately from the plain brand", /Cognicsa software 20 1 5\.0% 6\.0/.test(await bq("Cognicsa software")), await bq("Cognicsa software"));
  ok("Bengaluru aliases count for 'Cognicsa Bangalore'", /Cognicsa Bangalore 10 2/.test(await bq("Cognicsa Bangalore")));
  ok("no data is reported as 'none', never as a number", /none/.test(await bq("Cognicsa Warsaw")) && /none/.test(await bq("Cognicsa Poland")) && /none/.test(await bq("Cognicsa AI")));
  ok("branded vs non-branded split: branded 130 impressions, non-branded 300", /Branded impressions\s*130/i.test(t) && /Non-branded impressions\s*300/i.test(t), t.match(/Branded impressions[^\n]*\n[^\n]*/)?.[0]);
  ok("organic CTR and average position come from stored daily data", /Organic CTR \(28d\)\s*[\d.]+%/i.test(t) && /avg position \d/.test(t));
  ok("top non-branded queries exclude the brand", /software company in warsaw/.test(t) && (await page.locator("h3:has-text('Top non-branded queries') ~ table, h3:has-text('Top non-branded queries') + table").first().innerText().catch(() => "")).indexOf("cognicsa") === -1);

  // ---------- 6. Social referrals via the real GA4 sync ----------
  await go("/admin/seo/automations");
  ok("four new workflows are scheduled, disabled by default", ["indexing_sync", "brand_query_analysis", "social_referral_report", "service_page_analysis"].every((k) => sql(`SELECT enabled FROM "Automation" WHERE key='${k}'`) === "f"));
  const runNow = async (key) => { const f = page.locator("form", { has: page.locator(`input[name="key"][value="${key}"]`) }).filter({ has: page.getByRole("button", { name: "Run now" }) }); await submit(f, /Run now/); await sleep(3500); };
  sql(`INSERT INTO "Lead"(id,ref,kind,channel,"utmSource","utmMedium","utmCampaign","createdAt") VALUES ('l1','L-V1','contact','social','linkedin','social','launch',now()),('l2','L-V2','contact','social','instagram','social','bio',now()),('l3','L-V3','contact','social',NULL,NULL,NULL,now())`);
  await runNow("ga4_sync");
  ok("GA4 sync stored LinkedIn/Instagram landing rows (query-stripped paths, aggregates only)", Number(sql(`SELECT count(*) FROM "Ga4Dim" WHERE kind='social'`)) === 30 && sql(`SELECT count(*) FROM "Ga4Dim" WHERE kind='social' AND key LIKE '%?%'`) === "0" && sql(`SELECT count(*) FROM "Ga4Dim" WHERE kind='social' AND key LIKE '%@%'`) === "0", sql(`SELECT count(*) FROM "Ga4Dim" WHERE kind='social'`));
  await go("/admin/seo/visibility"); t = await text();
  const net = async (k) => (await page.locator(`tr[data-network="${k}"]`).innerText()).replace(/\s+/g, " ");
  ok("LinkedIn = linkedin.com + lnkd.in sessions (10 days x (6+3)), enquiry 1", /LinkedIn 90 /.test(await net("linkedin")) && /1$/.test(await net("linkedin")), await net("linkedin"));
  ok("Instagram = l.instagram.com sessions (10 days x 9), enquiry 1", /Instagram 90 /.test(await net("instagram")) && /1$/.test(await net("instagram")), await net("instagram"));
  ok("an enquiry without campaign source is disclosed as unattributable, not guessed", /1 social enquiry\(ies\) came without a campaign source/.test(t));
  ok("social landing pages listed", /\/technologies\/software-engineering/.test(t) && /Social landing pages/.test(t));
  ok("service page performance now reflects stored GSC and GA4 data", /\d/.test((await cov("software").catch(() => "")) || "") && Number(sql(`SELECT count(*) FROM "Ga4Page"`)) > 0);

  // ---------- 7. Scheduled jobs (no Google quota except inspection) ----------
  await go("/admin/seo/automations");
  const before = Number(sql(`SELECT count(*) FROM "UrlInspection"`));
  await runNow("indexing_sync");
  ok("indexing_sync job succeeded", sql(`SELECT status FROM "Job" WHERE type='indexing_sync' ORDER BY "createdAt" DESC LIMIT 1`) === "SUCCEEDED", sql(`SELECT status || ' ' || coalesce("lastError",'') FROM "Job" WHERE type='indexing_sync' ORDER BY "createdAt" DESC LIMIT 1`));
  ok("indexing_sync did not re-ask Google about fresh answers (quota-aware)", Number(sql(`SELECT count(*) FROM "UrlInspection"`)) === before);
  for (const k of ["brand_query_analysis", "social_referral_report", "service_page_analysis"]) { await runNow(k); ok(`${k} job succeeded`, sql(`SELECT status FROM "Job" WHERE type='${k}' ORDER BY "createdAt" DESC LIMIT 1`) === "SUCCEEDED", sql(`SELECT status || ' ' || coalesce("lastError",'') FROM "Job" WHERE type='${k}' ORDER BY "createdAt" DESC LIMIT 1`)); }
  const hist = JSON.parse(sql(`SELECT value::text FROM "Setting" WHERE key='visibility_history'`) || "{}");
  ok("dated measurements recorded for before/after comparison", ["indexing", "brand", "social", "services"].every((k) => hist[k]?.length === 1 && hist[k][0].at) && hist.brand[0].brandedImpressions === 130 && hist.indexing[0].indexed === 19 && hist.indexing[0].notIndexed === 1, JSON.stringify(Object.fromEntries(Object.entries(hist).map(([k, v]) => [k, v.length]))));
  ok("measurements contain aggregates only (no personal data)", !/@|phone|email/i.test(JSON.stringify(hist)));

  // ---------- 8. Overview card, CMS social override, existing SEO pages ----------
  await go("/admin/seo"); t = await text();
  ok("SEO overview shows the Brand visibility & indexing health card from real counts", (await page.locator("[data-visibility-card]").count()) === 1 && /19 of 20/.test(await page.locator("[data-visibility-card]").innerText()));
  await go("/admin/cms/settings");
  ok("CMS social settings show the official profiles as the defaults", (await page.locator("#s-linkedin").getAttribute("placeholder")) === LI && (await page.locator("#s-instagram").getAttribute("placeholder")) === IG);
  await page.locator("#s-instagram").fill("https://www.instagram.com/cognicsa.official/"); await page.getByRole("button", { name: /^Save$/ }).click(); await page.waitForLoadState("networkidle"); await sleep(800);
  await go("/");
  ok("a CMS social override replaces the default in the footer", (await page.locator('footer a[data-social="instagram"]').getAttribute("href")) === "https://www.instagram.com/cognicsa.official/");
  ok("...and in the Organization sameAs (still one Organization node)", JSON.stringify((await ld("/")).find((n) => n["@type"] === "Organization")?.sameAs) === JSON.stringify([LI, "https://www.instagram.com/cognicsa.official/"]));
  await go("/admin/cms/settings"); await page.locator("#s-instagram").fill(""); await page.getByRole("button", { name: /^Save$/ }).click(); await page.waitForLoadState("networkidle"); await sleep(800);
  await go("/");
  ok("clearing the override restores the official profile", (await page.locator('footer a[data-social="instagram"]').getAttribute("href")) === IG);
  for (const p of ["/admin/seo/search-console", "/admin/seo/audit", "/admin/seo/keywords", "/admin/seo/automations", "/admin/seo/integration-audit"]) { const r = await page.goto(B + p, { waitUntil: "networkidle" }); ok(`existing SEO page still loads: ${p}`, r.status() === 200 && !/Application error|Something went wrong/.test(await text())); }
  ok("no client-side exceptions during the run", errors.length === 0, errors.slice(0, 2).join(" | "));

  await br.close();
  const failed = results.filter((r) => r[0] === "FAIL").length;
  console.log(`\n${results.length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
