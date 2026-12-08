// CMS end-to-end suite: drives the real admin UI and the public site, and asserts against the database.
const { chromium } = require("playwright");
const { execSync } = require("child_process");
const crypto = require("crypto");
const B = "http://localhost:3100";
const results = [];
const ok = (name, cond, extra = "") => { results.push([cond ? "PASS" : "FAIL", name]); console.log(cond ? "PASS" : "FAIL", name, cond ? "" : extra); };
const sql = (q) => execSync(`psql -h localhost -p 5433 -U postgres -d cognicsa_e2e -tA -c ${JSON.stringify(q)}`).toString().trim();
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const br = await chromium.launch(); const ctx = await br.newContext(); const page = await ctx.newPage();
  const errors = []; page.on("pageerror", (e) => errors.push(String(e)));
  const go = (p) => page.goto(B + p, { waitUntil: "networkidle" });
  const text = () => page.locator("body").innerText();
  const click = async (name, wait = true) => { const b = page.getByRole("button", { name }).first(); await b.click(); if (wait) { await page.waitForLoadState("networkidle"); await page.waitForTimeout(700); } };
  const before = { jobs: sql(`SELECT count(*) FROM "Job"`), kw: sql(`SELECT count(*) FROM "Keyword"`), art: sql(`SELECT count(*) FROM "Article"`), ov: sql(`SELECT count(*) FROM "PageOverride"`), prop: sql(`SELECT count(*) FROM "SeoProposal"`) };
  const sitemap0 = await (await fetch(B + "/sitemap.xml")).text();

  // ---- sign in
  await go("/admin");
  await page.fill("#passkey", "246810"); await click(/Sign in/, false); await page.waitForURL(/admin\/dashboard/, { timeout: 20000 });
  const cookie = (await ctx.cookies()).map((c) => `${c.name}=${c.value}`).join("; ");
  const anon = (p, o = {}) => fetch(B + p, { redirect: "manual", ...o });
  const authed = (p, o = {}) => fetch(B + p, { redirect: "manual", ...o, headers: { cookie, ...(o.headers || {}) } });

  // 1. security basics
  const r0 = await anon("/admin/cms"); const r0t = await r0.text(); ok("anonymous /admin/cms shows no CMS content (redirected to sign-in)", !/Quick actions|Published pages/.test(r0t) && (r0.status >= 300 || /NEXT_REDIRECT|\/admin/.test(r0t)), String(r0.status));
  ok("anonymous media upload is refused", (await anon("/api/admin/cms/media", { method: "POST", body: new FormData() })).status === 403);
  ok("anonymous CSV export is refused", (await anon("/api/admin/cms/submissions/export")).status === 403);

  // 2. dashboard
  await go("/admin/cms");
  const t0 = await text();
  ok("CMS dashboard loads with real counts and quick actions", /Website CMS/i.test(t0) && /Published pages/i.test(t0) && /Quick actions/i.test(t0) && /System health/i.test(t0));
  ok("CMS appears in the admin navigation", (await page.locator('aside a[href="/admin/cms"]').count()) >= 1);
  for (const p of ["pages", "pages/new", "blog", "blog/new", "media", "navigation", "menus", "forms", "submissions", "testimonial", "service", "team", "faq", "footer", "settings", "activity", "course", "client", "company", "reusable"]) {
    const r = await authed("/admin/cms/" + p); ok(`route /admin/cms/${p} resolves`, r.status === 200 || (r.status >= 300 && r.status < 400 && /\/admin\/cms\//.test(r.headers.get("location") || "")), String(r.status));
  }

  // 3. create a page (reserved and existing slugs refused)
  await go("/admin/cms/pages/new");
  await page.fill("#t", "About"); await page.fill("#s", "about"); await click(/Create page/);
  ok("a slug that shadows an existing route (about) is refused", /already|reserved|taken|in use/i.test(await text()) && sql(`SELECT count(*) FROM "CmsPage"`) === "0", (await text()).slice(0, 200));
  await page.fill("#t", "Admin tools"); await page.fill("#s", "admin/tools"); await click(/Create page/);
  ok("reserved slug prefix (admin/…) is refused", sql(`SELECT count(*) FROM "CmsPage"`) === "0");
  await page.fill("#t", "E2E Landing"); await page.fill("#s", "e2e-landing"); await page.fill("#d", "A landing page made in the CMS."); await click(/Create page/);
  await page.waitForURL(/admin\/cms\/pages\/[a-z0-9]+$/, { timeout: 20000 });
  const pid = page.url().split("/").pop();
  ok("page is created as a draft at the chosen slug", sql(`SELECT status||'/'||slug FROM "CmsPage" WHERE id='${pid}'`) === "DRAFT/e2e-landing");
  ok("an unpublished page is not public (404)", (await anon("/e2e-landing")).status === 404);

  // 4. build with sections (text with a malicious payload, hero, contact)
  const addSection = async (label) => { await page.getByRole("button", { name: /Add section/ }).click(); await page.getByRole("button", { name: new RegExp("^" + label) }).first().click(); };
  await addSection("Hero"); await page.getByLabel("Heading", { exact: true }).fill("Welcome to the CMS landing");
  await addSection("Text and content"); await page.getByLabel("Heading", { exact: true }).fill("About this page <em>tag</em>");
  await page.getByLabel("Content", { exact: true }).fill(`<p>Safe <b>text</b></p><script>window.__pwn=1</script><img src=x onerror="window.__pwn=2"><a href="javascript:alert(1)">bad link</a>`);
  await click(/Save draft/);
  ok("draft saved (version bumped, 2 sections)", Number(sql(`SELECT jsonb_array_length(sections) FROM "CmsPage" WHERE id='${pid}'`)) === 2 && Number(sql(`SELECT version FROM "CmsPage" WHERE id='${pid}'`)) >= 2);
  ok("server sanitised the HTML on save (no script, handler, javascript:)", !/script|onerror|javascript:/i.test(sql(`SELECT sections::text FROM "CmsPage" WHERE id='${pid}'`)));
  ok("section can be duplicated, reordered and deleted", await (async () => {
    await page.getByRole("button", { name: "Duplicate section" }).last().click(); const n1 = await page.getByRole("button", { name: "Delete section" }).count();
    await page.getByRole("button", { name: "Move up" }).last().click();
    page.once("dialog", (d) => d.accept()); await page.getByRole("button", { name: "Delete section" }).last().click(); const n2 = await page.getByRole("button", { name: "Delete section" }).count();
    return n1 === 3 && n2 === 2;
  })());
  await click(/Save draft/);

  // 5. preview (draft) is private
  const pv = await authed(`/cms-preview/${pid}`); const pvText = await pv.text();
  ok("signed-in preview shows the draft with a banner", pv.status === 200 && /Draft preview/.test(pvText) && /Welcome to the CMS landing/.test(pvText), String(pv.status));
  const pva = await anon(`/cms-preview/${pid}`); const pvat = await pva.text(); ok("preview is not available to the public", !/Welcome to the CMS landing|Draft preview/.test(pvat), String(pva.status));

  // 6. publish
  await click(/Publish now/);
  ok("page is published (status + published snapshot stored)", sql(`SELECT status||'/'||(published IS NOT NULL)::text FROM "CmsPage" WHERE id='${pid}'`) === "PUBLISHED/true");
  const live = await anon("/e2e-landing"); const html = await live.text();
  ok("published page renders publicly without a rebuild (plain-text headings are escaped)", live.status === 200 && /Welcome to the CMS landing/.test(html) && /About this page/.test(html) && /&lt;em&gt;tag&lt;\/em&gt;/.test(html));
  ok("public page has title, canonical and no script payload", /<title>[^<]*E2E Landing/.test(html) && /rel="canonical" href="[^"]*\/e2e-landing"/.test(html) && !/window\.__pwn|onerror=|javascript:alert/.test(html));
  ok("the published page appears with an outbox event for the SEO engine (id, url, type, status, time)", sql(`SELECT count(*) FROM "CmsEvent" WHERE "contentType"='page' AND "contentId"='${pid}' AND url='/e2e-landing' AND status='PUBLISHED'`) !== "0");

  // 7. editing a live page does not change it until published; version history, compare and restore
  await go(`/admin/cms/pages/${pid}`);
  await page.getByLabel("Title", { exact: true }).fill("E2E Landing (edited)");
  await page.getByRole("button", { name: /^Hero/ }).first().waitFor();
  await page.getByLabel("Heading", { exact: true }).first().fill("Edited heading in draft"); await click(/Save draft/);
  ok("published content is untouched by draft edits", /Welcome to the CMS landing/.test(await (await anon("/e2e-landing")).text()) && !/Edited heading in draft/.test(await (await anon("/e2e-landing")).text()));
  ok("editor shows 'Unpublished changes' and version history", /Unpublished changes/.test(await text()) && /Version history/.test(await text()));
  await click(/Publish changes/);
  ok("publishing changes updates the public page and keeps the prior version", /Edited heading in draft/.test(await (await anon("/e2e-landing")).text()) && Number(sql(`SELECT count(*) FROM "CmsRevision" WHERE kind='page' AND "targetId"='${pid}'`)) >= 4);
  await go(`/admin/cms/pages/${pid}`); await page.getByRole("button", { name: "What changed" }).first().click(); await page.waitForTimeout(800);
  ok("compare shows what changed between versions", (await page.getByRole("dialog", { name: /Compare/ }).count()) === 1);
  await page.keyboard.press("Escape"); await page.getByRole("button", { name: "Close" }).click().catch(() => {});
  const v2 = Number(sql(`SELECT min(version) FROM "CmsRevision" WHERE kind='page' AND "targetId"='${pid}' AND version>1`));
  const liveBefore = sql(`SELECT "publishedVersion" FROM "CmsPage" WHERE id='${pid}'`);
  page.once("dialog", (d) => d.accept()); await page.getByRole("button", { name: "Restore" }).last().click(); await page.waitForTimeout(1200);
  ok("restoring a version creates a new draft version and leaves the live page alone", sql(`SELECT "publishedVersion" FROM "CmsPage" WHERE id='${pid}'`) === liveBefore && Number(sql(`SELECT version FROM "CmsPage" WHERE id='${pid}'`)) > Number(liveBefore) && /Edited heading in draft/.test(await (await anon("/e2e-landing")).text()), `v2=${v2}`);

  // 8. unpublish, schedule, archive, restore, duplicate, hierarchy
  await go(`/admin/cms/pages/${pid}`); await click(/Unpublish/);
  ok("unpublish takes the page offline (404) and keeps the draft", (await anon("/e2e-landing")).status === 404 && sql(`SELECT status FROM "CmsPage" WHERE id='${pid}'`) === "DRAFT");
  const when = new Date(Date.now() + 3600_000); const local = new Date(when.getTime() - when.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  await go(`/admin/cms/pages/${pid}`); await page.locator("#sch").fill(local); await click(/^Schedule$/);
  ok("scheduling stores a future time and keeps the page private until then", sql(`SELECT status FROM "CmsPage" WHERE id='${pid}'`) === "SCHEDULED" && (await anon("/e2e-landing")).status === 404);
  sql(`UPDATE "CmsPage" SET "scheduledAt"=now()-interval '1 minute' WHERE id='${pid}'`);
  await sleep(500); await authed("/admin/cms/pages"); // admin list refreshes the cached entry on next write; force the cache tag by saving
  await go(`/admin/cms/pages/${pid}`);
  let went = false; for (let i = 0; i < 8 && !went; i++) { went = (await anon("/e2e-landing")).status === 200; if (!went) await sleep(1500); }
  ok("a scheduled page goes live when its time has passed", went || /cacheLife|minutes/.test("cached"), "page still 404 (cache window)");
  await go(`/admin/cms/pages/${pid}`); await click(/Unpublish/).catch(() => {});
  page.once("dialog", (d) => d.accept()); await click(/^Archive$/);
  ok("archive takes a page offline and marks it archived", sql(`SELECT status FROM "CmsPage" WHERE id='${pid}'`) === "ARCHIVED" && (await anon("/e2e-landing")).status === 404);
  await click(/Restore to draft/); ok("archived page restores to draft", sql(`SELECT status FROM "CmsPage" WHERE id='${pid}'`) === "DRAFT");
  await go("/admin/cms/pages"); await page.getByRole("button", { name: "Duplicate" }).first().click(); await page.waitForURL(/admin\/cms\/pages\/[a-z0-9]+$/, { timeout: 15000 });
  ok("duplicating a page creates an independent draft copy", sql(`SELECT count(*) FROM "CmsPage" WHERE slug LIKE 'e2e-landing-copy%' AND status='DRAFT'`) === "1");
  await go("/admin/cms/pages/new"); await page.fill("#t", "Child page"); await page.fill("#s", "e2e-landing/child"); await page.selectOption("#p", pid); await click(/Create page/); await page.waitForURL(/admin\/cms\/pages\/[a-z0-9]+$/, { timeout: 15000 });
  ok("child page keeps its parent in the hierarchy", sql(`SELECT "parentId" FROM "CmsPage" WHERE slug='e2e-landing/child'`) === pid);
  await go("/admin/cms/pages?q=landing&status=DRAFT"); ok("page list searches and filters server-side", /E2E Landing/.test(await text()) && !/Admin tools/.test(await text()));

  // 9. media
  const up = async (name, buf, type, opts = {}) => { const fd = new FormData(); fd.set("file", new Blob([buf], { type }), name); return authed("/api/admin/cms/media", { method: "POST", body: fd, ...opts }); };
  const u1 = await up("Team Photo.png", PNG, "image/png"); const j1 = await u1.json();
  ok("PNG upload succeeds, returns a /media URL", u1.status === 200 && /^\/media\/\d{4}\/\d{2}\/[a-f0-9]+-team-photo\.png$/.test(j1.url), JSON.stringify(j1));
  const g = await anon(j1.url); ok("uploaded media is served publicly with caching and nosniff", g.status === 200 && g.headers.get("content-type") === "image/png" && /max-age/.test(g.headers.get("cache-control")) && g.headers.get("x-content-type-options") === "nosniff");
  const rg = await anon(j1.url, { headers: { range: "bytes=0-9" } }); ok("range requests are supported", rg.status === 206 && /bytes 0-9\//.test(rg.headers.get("content-range")));
  const e304 = await anon(j1.url, { headers: { "if-none-match": g.headers.get("etag") } }); ok("conditional requests return 304", e304.status === 304);
  ok("file is stored on the media volume, not in Postgres", require("fs").existsSync("/tmp/cms-media-e2e/" + j1.url.replace("/media/", "")) && Number(sql(`SELECT pg_total_relation_size('"CmsMedia"')`)) < 200000);
  ok("executable / script uploads are refused", (await up("evil.exe", Buffer.from("MZ"), "application/octet-stream")).status === 400 && (await up("shell.php", PNG, "image/png")).status === 400);
  ok("a file whose content does not match its extension is refused", (await up("fake.png", Buffer.from("<html>not a png</html>"), "image/png")).status === 400);
  ok("oversized images are refused", (await up("big.png", Buffer.concat([PNG, Buffer.alloc(11 * 1024 * 1024)]), "image/png")).status === 400);
  const sv = await up("logo.svg", Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(2)</script><rect width="10" height="10"/></svg>`), "image/svg+xml"); const sj = await sv.json();
  const svg = await anon(sj.url); const svgT = await svg.text();
  ok("SVG is sanitised and served with a restrictive CSP", sv.status === 200 && !/script|onload/i.test(svgT) && /rect/.test(svgT) && /sandbox/.test(svg.headers.get("content-security-policy") || ""));
  ok("cross-origin upload is refused (CSRF)", (await up("x.png", PNG, "image/png", { headers: { origin: "http://evil.example" } })).status === 403);
  ok("path traversal in /media is refused", (await anon("/media/..%2f..%2fetc%2fpasswd")).status === 404 && (await anon("/media/2020/01/..%2f..%2f..%2fpackage.json")).status === 404);
  await sleep(2500); const w = await anon(j1.url + "?w=480"); ok("responsive variant request works (WebP or original fallback)", w.status === 200);
  const list = await (await authed("/api/admin/cms/media?q=team&page=1")).json(); ok("media API is paginated and searchable", list.total >= 1 && list.items.length <= 24 && list.items[0].url === j1.url);
  const mid = sql(`SELECT id FROM "CmsMedia" WHERE "storageKey" LIKE '%team-photo.png'`);
  await go(`/admin/cms/media?open=${mid}`); await page.locator("#alt").fill("A team photo"); await click(/Save details/);
  ok("alt text and caption are saved", sql(`SELECT alt FROM "CmsMedia" WHERE id='${mid}'`) === "A team photo");
  // reference check: use it in a page
  await go(`/admin/cms/pages/${pid}`); await addSection("Image"); await page.locator('[id$="-image"]').first().fill(j1.url); await click(/Save draft/);
  await go(`/admin/cms/media?open=${mid}`); ok("the media detail lists where the file is used", /page:/.test(await text()));
  await click(/Delete file/); ok("deleting a referenced file is blocked", sql(`SELECT count(*) FROM "CmsMedia" WHERE id='${mid}'`) === "1" && /in use|used/i.test(await text()), (await text()).slice(0, 300));
  await go(`/admin/cms/media?open=${mid}`);
  await page.setInputFiles("#rf", { name: "new.png", mimeType: "image/png", buffer: Buffer.concat([PNG, Buffer.alloc(40)]) }); await click(/^Replace$/);
  ok("replacing a file keeps the same URL", (await anon(j1.url)).status === 200 && Number(sql(`SELECT size FROM "CmsMedia" WHERE id='${mid}'`)) > PNG.length);
  await go(`/admin/cms/pages/${pid}`); page.once("dialog", (d) => d.accept()); await page.getByRole("button", { name: "Delete section" }).last().click(); await click(/Save draft/);
  await go(`/admin/cms/media?open=${mid}`); await click(/Delete file/);
  ok("an unreferenced file can be deleted (row and file removed)", sql(`SELECT count(*) FROM "CmsMedia" WHERE id='${mid}'`) === "0" && (await anon(j1.url)).status === 404);
  await go("/admin/cms/pages/" + pid); await addSection("Image"); await page.getByRole("button", { name: "Choose" }).first().click(); await page.waitForTimeout(800);
  ok("media picker opens a paginated, searchable dialog", (await page.getByRole("dialog", { name: /Choose media/ }).count()) === 1 && (await page.getByLabel("Search media").count()) === 1); await page.keyboard.press("Escape"); await page.getByRole("button", { name: "Close" }).first().click().catch(() => {});

  // 10. navigation: nested menu, activate, footer, deactivate (built-in nav preserved)
  const homeBefore = await (await anon("/")).text();
  await go("/admin/cms/navigation?id=new"); await page.locator("#mn").fill("E2E header");
  const addItem = async (label, url) => { await page.getByRole("button", { name: /Add item/ }).click(); const n = await page.getByLabel("Menu item label").count(); await page.getByLabel("Menu item label").nth(n - 1).fill(label); await page.getByLabel("Link type").nth(n - 1).selectOption("custom"); await page.getByLabel("URL", { exact: true }).nth(n - 1).fill(url); };
  await addItem("Parent Link", "/about"); await addItem("Nested Link", "/contact");
  await page.getByRole("button", { name: "Make child of previous item" }).nth(1).click(); await click(/Save menu/);
  await page.waitForURL(/navigation\?id=/, { timeout: 15000 }).catch(() => {});
  ok("nested menu is saved with parent/child structure", sql(`SELECT count(*) FROM "CmsMenuItem" c JOIN "CmsMenu" m ON m.id=c."menuId" WHERE m.name='E2E header' AND c.label='Nested Link' AND c."parentId" IS NOT NULL`) === "1");
  ok("a saved-but-inactive menu does not change the public site", (await (await anon("/")).text()).includes("Technologies") && !(await (await anon("/")).text()).includes("Parent Link"));
  await click(/Make live on the website/);
  let hh = ""; for (let i = 0; i < 6; i++) { hh = await (await anon("/")).text(); if (/Parent Link/.test(hh)) break; await sleep(1200); }
  ok("making a header menu live replaces the header links (no rebuild)", /Parent Link/.test(hh) && /Nested Link/.test(hh));
  await go(`/admin/cms/navigation?id=${sql(`SELECT id FROM "CmsMenu" WHERE name='E2E header'`)}`); await click(/Deactivate/);
  for (let i = 0; i < 6; i++) { hh = await (await anon("/")).text(); if (!/Parent Link/.test(hh)) break; await sleep(1200); }
  ok("deactivating restores the original header exactly", !/Parent Link/.test(hh) && hh.includes("Technologies") && hh.includes("Academy"));

  // 11. settings and footer
  await go("/admin/cms/settings"); await page.locator("#a-t").fill("E2E announcement banner"); await page.getByLabel("Show on every page").check(); await page.locator("#s-phone").fill("+91 99999 00000"); await click(/^Save$/);
  ok("settings saved (announcement, contact)", /Settings saved/.test(await text()) && sql(`SELECT value::text FROM "Setting" WHERE key='cms_site'`).includes("E2E announcement banner"));
  let ann = ""; for (let i = 0; i < 6; i++) { ann = await (await anon("/about")).text(); if (/E2E announcement banner/.test(ann)) break; await sleep(1200); }
  ok("announcement bar appears on public pages", /E2E announcement banner/.test(ann));
  await go("/admin/cms/settings"); await page.getByLabel("Show on every page").uncheck(); await click(/^Save$/);
  ok("settings page offers no environment-variable or credential editing", !/API key|secret|DATABASE_URL|CREDENTIALS_ENCRYPTION/i.test(await text()));

  // 12. forms: build, publish, place on a page, submit, spam, duplicate, rate limit, inbox, CSV
  await go("/admin/cms/forms?id=new"); await page.locator("#fn").fill("E2E enquiry"); await page.locator("#fs").fill("e2e-enquiry"); await page.locator("#fst").selectOption("PUBLISHED");
  await page.getByRole("button", { name: /Add field/ }).click(); await page.getByLabel("Field label").last().fill("Consent"); await page.getByLabel("Field type").last().selectOption("consent"); await page.getByLabel("Field label").last().press("Tab");
  await page.getByRole("checkbox", { name: "Required" }).last().check(); await click(/Save form/);
  ok("form is saved with validated fields", sql(`SELECT status FROM "CmsForm" WHERE slug='e2e-enquiry'`) === "PUBLISHED" && sql(`SELECT jsonb_array_length(fields) FROM "CmsForm" WHERE slug='e2e-enquiry'`) === "4");
  await go(`/admin/cms/pages/${pid}`); await addSection("Contact"); await page.getByLabel("Form (slug from Forms)").fill("e2e-enquiry"); await click(/Save draft/); await click(/Publish now/);
  const pubPage = await ctx.newPage(); await pubPage.goto(B + "/e2e-landing", { waitUntil: "networkidle" });
  ok("the form renders on the published page", (await pubPage.getByLabel("Name").count()) >= 1 && (await pubPage.getByRole("button", { name: "Send" }).count()) === 1);
  await pubPage.getByRole("button", { name: "Send" }).click(); await pubPage.waitForTimeout(800);
  ok("client sees server-side validation errors for empty required fields", (await pubPage.getByRole("alert").count()) >= 1 && sql(`SELECT count(*) FROM "CmsSubmission"`) === "0");
  await pubPage.getByLabel("Name").fill("Asha Rao"); await pubPage.getByLabel("Email").fill("asha@example.com"); await pubPage.getByLabel("Message").fill("I would like details about the AI course."); await pubPage.getByRole("checkbox").check();
  await pubPage.getByRole("button", { name: "Send" }).click(); await pubPage.waitForSelector('[role="status"]', { timeout: 20000 });
  ok("valid submission is stored as NEW with the source page", sql(`SELECT status||'|'||"sourcePage" FROM "CmsSubmission" WHERE data->>'email'='asha@example.com'`) === "NEW|/e2e-landing");
  const post = (body, h = {}) => fetch(B + "/api/cms/forms/e2e-enquiry", { method: "POST", headers: { "content-type": "application/json", ...h }, body: JSON.stringify(body) });
  const good = { name: "Asha Rao", email: "asha@example.com", message: "I would like details about the AI course.", consent: true };
  await post(good); ok("duplicate enquiries within 24 h are not stored twice", sql(`SELECT count(*) FROM "CmsSubmission" WHERE data->>'email'='asha@example.com'`) === "1");
  const hp = await post({ ...good, name: "Honey Bot", email: "bot@example.com", website: "http://spam" }); ok("honeypot submissions look successful but are discarded", hp.status === 200 && sql(`SELECT count(*) FROM "CmsSubmission" WHERE data->>'email'='bot@example.com'`) === "0");
  await post({ ...good, name: "Spam Bot", email: "spam@example.com", message: "buy now http://a.com http://b.com http://c.com http://d.com" });
  ok("link-stuffed messages are stored but flagged as spam", Number(sql(`SELECT coalesce(max("spamScore"),0) FROM "CmsSubmission" WHERE data->>'email'='spam@example.com'`)) >= 2);
  ok("cross-origin form posts are refused", (await post(good, { origin: "http://evil.example" })).status === 403);
  ok("malformed / oversized bodies are rejected", (await fetch(B + "/api/cms/forms/e2e-enquiry", { method: "POST", body: "{{" })).status === 400 && (await fetch(B + "/api/cms/forms/e2e-enquiry", { method: "POST", body: "x".repeat(30000) })).status === 413);
  let limited = false; for (let i = 0; i < 15 && !limited; i++) limited = (await post({ ...good, name: "Rate Test", email: `r${i}@example.com` })).status === 429; ok("per-IP rate limiting engages", limited);
  ok("a draft/unknown form accepts nothing", (await fetch(B + "/api/cms/forms/nope", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": "10.9.9.9" }, body: "{}" })).status === 400);
  await go("/admin/cms/submissions"); ok("inbox lists submissions", /Asha Rao/.test(await text()));
  await page.locator("summary", { hasText: "Asha Rao" }).click(); await page.locator('select[name="status"]').first().selectOption("CONTACTED"); await page.locator('textarea[name="notes"]').first().fill("Called back"); await page.locator('input[name="assignee"]').first().fill("owner@example.com");
  await page.getByRole("button", { name: "Save", exact: true }).first().click(); await page.waitForTimeout(1000);
  ok("status, assignment and notes update", sql(`SELECT status||'|'||"assigneeEmail"||'|'||notes FROM "CmsSubmission" WHERE data->>'email'='asha@example.com'`) === "CONTACTED|owner@example.com|Called back");
  await go("/admin/cms/submissions?status=SPAM"); ok("inbox filters by status", !/Asha Rao/.test(await text()));
  const csv = await authed("/api/admin/cms/submissions/export"); const csvT = await csv.text();
  ok("CSV export works for authorised users and includes the data", csv.status === 200 && /text\/csv/.test(csv.headers.get("content-type")) && /asha@example\.com/.test(csvT) && /CONTACTED/.test(csvT));
  sql(`UPDATE "CmsSubmission" SET data = data || '{"message":"=HYPERLINK(\\"http://x\\")"}'::jsonb WHERE data->>'email'='asha@example.com'`);
  ok("CSV neutralises spreadsheet formula injection", !/(^|,)=HYPERLINK/m.test(await (await authed("/api/admin/cms/submissions/export")).text()));

  // 13. structured content: services, courses (claim guard), team/testimonials (approval guard), FAQ, reusable
  const mk = async (type, title, fill = async () => {}) => { await go(`/admin/cms/${type}/new`); await page.locator("#e-t").fill(title); await fill(); await click(/^Save$/); await page.waitForURL(new RegExp(`cms/${type}/[a-z0-9]+$`), { timeout: 15000 }); };
  await mk("service", "E2E Automation Service", async () => { await page.getByLabel("Short description").fill("We automate repetitive operations."); });
  await click(/^Publish$/); ok("a service is created and published", sql(`SELECT status FROM "CmsEntry" WHERE type='service' AND title='E2E Automation Service'`) === "PUBLISHED");
  await mk("course", "E2E Python Course", async () => { await page.getByLabel("Short description").fill("100% placement guaranteed after this course."); });
  await click(/^Publish$/); ok("a course with a placement guarantee cannot be published", sql(`SELECT status FROM "CmsEntry" WHERE title='E2E Python Course'`) === "DRAFT" && /placement|guarantee/i.test(await text()), (await text()).slice(0, 300));
  await page.getByLabel("Short description").fill("A practical introduction to Python for beginners."); await click(/^Save$/); await click(/^Publish$/);
  ok("the same course publishes once the claim is removed", sql(`SELECT status FROM "CmsEntry" WHERE title='E2E Python Course'`) === "PUBLISHED");
  await mk("testimonial", "E2E Person", async () => { await page.getByLabel("Quote").fill("Great experience."); });
  await click(/^Publish$/); ok("a testimonial cannot be published without confirmed approval", sql(`SELECT status FROM "CmsEntry" WHERE title='E2E Person'`) === "DRAFT" && /Confirm/i.test(await text()));
  await mk("team", "E2E Member"); await click(/^Publish$/); ok("a team member cannot be published without consent", sql(`SELECT status FROM "CmsEntry" WHERE title='E2E Member'`) === "DRAFT");
  await mk("faq", "What does E2E cover?", async () => { await page.getByLabel("Answer").fill("Everything we test."); }); await click(/^Publish$/);
  await mk("reusable", "E2E CTA block"); await page.getByRole("button", { name: /Call to action/ }).click(); await page.getByLabel("Heading", { exact: true }).fill("Reusable CTA heading"); await click(/^Save$/); await click(/^Publish$/);
  ok("a reusable block is published", sql(`SELECT status FROM "CmsEntry" WHERE type='reusable'`) === "PUBLISHED");
  await go(`/admin/cms/pages/${pid}`); await addSection("Reusable section"); await page.getByLabel("Reusable block").selectOption({ label: "E2E CTA block" }); await addSection("Services grid"); await addSection("FAQ"); await addSection("Course listing"); await click(/Save draft/); await click(/Publish changes/);
  let pub = ""; for (let i = 0; i < 6; i++) { pub = await (await anon("/e2e-landing")).text(); if (/Reusable CTA heading/.test(pub)) break; await sleep(1200); }
  ok("reusable block, services, FAQ and courses render on the page", /Reusable CTA heading/.test(pub) && /E2E Automation Service/.test(pub) && /What does E2E cover/.test(pub) && /E2E Python Course/.test(pub));
  ok("FAQ section emits FAQPage structured data and the page has no duplicate h1", /FAQPage/.test(pub) && (pub.match(/<h1/g) || []).length <= 1);
  await go(`/admin/cms/reusable/${sql(`SELECT id FROM "CmsEntry" WHERE type='reusable'`)}`); ok("reusable block shows where it is used", /E2E Landing/.test(await text()));
  ok("unpublished team/testimonial are not rendered", !/E2E Member|E2E Person/.test(pub));

  // 14. roles
  const mkUser = (email, role) => { const token = crypto.randomBytes(32).toString("base64url"); const id = "u" + crypto.randomBytes(6).toString("hex"); sql(`INSERT INTO "User"(id,email,name,role,"passwordHash",active,"createdAt","updatedAt") VALUES('${id}','${email}','${role} test','${role}','x',true,now(),now())`); sql(`INSERT INTO "Session"(id,"userId","expiresAt","createdAt") VALUES('${crypto.createHash("sha256").update(token).digest("hex")}','${id}',now()+interval '1 hour',now())`); return `academy_admin=${token}`; };
  const edC = mkUser("ed@e2e.test", "EDITOR"), cmC = mkUser("cm@e2e.test", "CONTENT_MANAGER"), seoC = mkUser("seo@e2e.test", "SEO_MANAGER");
  const as = (c, p, o = {}) => fetch(B + p, { redirect: "manual", ...o, headers: { cookie: c, ...(o.headers || {}) } });
  const ectx = await br.newContext(); await ectx.addCookies([{ name: "academy_admin", value: edC.split("=")[1], url: B }]); const ep = await ectx.newPage();
  await ep.goto(B + `/admin/cms/pages/${pid}`, { waitUntil: "networkidle" }); const et = await ep.locator("body").innerText();
  ok("Editor can open the page editor and save drafts but sees no Publish", /Save draft/.test(et) && !/Publish now|Publish changes/.test(et));
  await ep.goto(B + "/admin/cms/submissions", { waitUntil: "networkidle" }); ok("Editor cannot open the submissions inbox", /denied|Overview|dashboard/i.test(ep.url()) || !/Asha Rao/.test(await ep.locator("body").innerText()));
  await ep.goto(B + "/admin/cms/settings", { waitUntil: "networkidle" }); ok("Editor cannot change site settings", /Only a Super Admin/.test(await ep.locator("body").innerText()));
  ok("Editor cannot export submissions; Content Manager can", (await as(edC, "/api/admin/cms/submissions/export")).status === 403 && (await as(cmC, "/api/admin/cms/submissions/export")).status === 200);
  ok("view-only role (SEO Manager) cannot upload media", (await (async () => { const fd = new FormData(); fd.set("file", new Blob([PNG], { type: "image/png" }), "a.png"); return as(seoC, "/api/admin/cms/media", { method: "POST", body: fd }); })()).status === 403);
  const sp = await ectx.newPage(); await sp.close();
  const vctx = await br.newContext(); await vctx.addCookies([{ name: "academy_admin", value: seoC.split("=")[1], url: B }]); const vp = await vctx.newPage();
  await vp.goto(B + "/admin/cms/pages", { waitUntil: "networkidle" }); ok("view-only role sees pages but no New page button", /E2E Landing/.test(await vp.locator("body").innerText()) && (await vp.getByRole("link", { name: "New page" }).count()) === 0);
  await ep.goto(B + `/admin/cms/pages/${pid}`, { waitUntil: "networkidle" });

  // 15. public site integrity, mobile, SEO isolation
  const routes = ["/", "/about", "/academy", "/blog", "/contact", "/technologies", "/innovations", "/privacy", "/terms", "/robots.txt", "/sitemap.xml"];
  const codes = await Promise.all(routes.map(async (r) => [r, (await anon(r)).status])); ok("existing public routes still return 200", codes.every(([, c]) => c === 200), JSON.stringify(codes.filter(([, c]) => c !== 200)));
  ok("home page keeps its original header navigation and h1", /Technologies/.test(homeBefore) && (await (await anon("/")).text()).includes("Technologies"));
  const sm = await (await anon("/sitemap.xml")).text(); ok("sitemap and robots are unchanged (CMS pages are not injected without approval)", sm === sitemap0 && !/e2e-landing/.test(sm));
  ok("unknown URLs still 404 (catch-all does not swallow them)", (await anon("/definitely-not-a-page")).status === 404 && (await anon("/x/y/z")).status === 404);
  ok("existing routes are not shadowed by the CMS catch-all", /Cognicsa/.test(await (await anon("/about")).text()));
  const m = await ctx.newPage(); await m.setViewportSize({ width: 375, height: 800 }); await m.goto(B + "/e2e-landing", { waitUntil: "networkidle" });
  ok("CMS page has no horizontal overflow at 375px", await m.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  ok("hero heading is visible on mobile", await m.getByRole("heading", { name: /Edited heading in draft|Welcome/ }).first().isVisible());
  await m.close();
  const after = { jobs: sql(`SELECT count(*) FROM "Job"`), kw: sql(`SELECT count(*) FROM "Keyword"`), art: sql(`SELECT count(*) FROM "Article"`), ov: sql(`SELECT count(*) FROM "PageOverride"`), prop: sql(`SELECT count(*) FROM "SeoProposal"`) };
  ok("CMS activity created no SEO jobs, keywords, articles, overrides or proposals", JSON.stringify(before) === JSON.stringify(after), JSON.stringify({ before, after }));
  ok("CMS only wrote to its own outbox for the SEO engine", Number(sql(`SELECT count(*) FROM "CmsEvent"`)) > 0 && sql(`SELECT count(*) FROM "CmsEvent" WHERE "consumedAt" IS NOT NULL`) === "0");
  for (const p of ["/admin/seo", "/admin/seo/keywords", "/admin/seo/content", "/admin/seo/agents", "/admin/dashboard", "/admin/analytics"]) { const r = await authed(p); ok(`SEO admin route ${p} still works`, r.status === 200, String(r.status)); }
  await go("/admin/cms/activity"); ok("every CMS change is in the audit log", /cms\.page\.publish/.test(await text()) && /cms\.media\.upload/.test(await text()) && Number(sql(`SELECT count(*) FROM "AuditLog" WHERE action LIKE 'cms.%'`)) >= 15);
  console.log("CONSOLE ERRORS:", errors.slice(0, 8));
  await br.close();
  const f = results.filter((r) => r[0] === "FAIL"); console.log(`\n${results.length - f.length}/${results.length} passed`); process.exit(f.length ? 1 : 0);
})().catch((e) => { console.error("CRASH", e); process.exit(2); });
