# COGNICSA — GOOGLE SEARCH VISIBILITY & BRAND AUTHORITY REPORT

Date: 10 December 2026 · Website: https://cognicsa.com · Branch `claude/zen-lovelace-bqkekl`

## Read this first

This work **extends the existing SEO engine**; it does not replace it. The same app, the same Prisma/Postgres database, the same Google integration, scheduler, AI orchestrator and admin panel are used. One additive migration was made (two nullable columns on `UrlInspection`). No existing table, route or feature was removed.

**What this report can and cannot say.** I have no access to your production database, your Search Console property or your GA4 property, and the new code is not yet deployed. So:

- Everything marked **Built and tested** was verified in a local environment where Google answers from a stand-in server (`tests/e2e/mock.js`). That proves the application's behaviour. It does not prove anything about Google.
- Everything marked **Not measured** needs the new admin page to be opened in production after deployment. No indexing status, impression, click, ranking or referral figure for the real site appears anywhere in this report, because none was available. No ranking improvement is claimed.

## 1. Google Search Console connection verification

| Item | Result |
|---|---|
| Is the production property connected and which one is selected? | **Not measured.** The connection panel is at Admin → Search Console tools and the new Visibility & brand page. |
| Does the app detect a wrong property? | **Built and tested.** If the selected property does not contain the site's URLs, the page shows "N of 20 URLs are outside this property" and refuses to inspect, naming the host the property must match. This is the exact failure behind "URL is unknown to Google". |
| Live host state today (curl, 10 Dec 2026, 06:52 UTC, after your Vercel change) | `https://cognicsa.com/` → 200; `https://www.cognicsa.com/` → 307 to `https://cognicsa.com/`; sitemap 200 with 20 URLs; `robots.txt` names `https://cognicsa.com/sitemap.xml`; homepage canonical `https://cognicsa.com`. Consistent. |

## 2. Actual indexing status of important pages

**Not measured.** Google has not been asked yet. The new module (Admin → Visibility & brand → "Google indexing status of important pages") asks Google through the URL Inspection API and stores each answer. A URL that is in the sitemap but has never been inspected is shown as **Not checked**, never as indexed. The status "Indexed" is shown only when Google's own verdict is `PASS`.

Per URL it reports: indexed or not, last crawl, crawl allowed, indexing allowed, page-fetch status, declared canonical, Google-selected canonical, the sitemaps Google found the URL in (newly stored), the exclusion reason, and a corrective action derived from the fields Google returned. Pages are grouped as in the brief (homepage, about, contact, software, AI and automation, digital transformation, hardware/IoT, training/Academy, internships, blog).

Two groups have no URLs, stated plainly on the page: **there is no internship page on the site**, and **the blog has no published articles**.

How it stays within Google's quota: at most 15 inspections per manual run and 12 per scheduled run; only URLs with no answer or an answer older than 24 hours; a ceiling of 400 inspections per rolling 24 hours (Google's limit is 2,000); the run stops at the first quota or permission error.

## 3. Technical problems

| Check | Finding |
|---|---|
| Host consistency (declared host vs the host that answers 200, and the other host's redirect) | **New automated check**, dated, stored, shown on the page, re-run by the daily job, with a notification when a *new* problem appears. Found and fixed earlier today at platform level (your Vercel change). |
| Sitemap URLs resolve with 200 (no redirects) | New check samples every fifth URL plus the homepage. |
| `robots.txt` names a sitemap that returns 200 | New check. |
| noindex, canonicals, titles, descriptions, H1, structured data, broken links, orphan pages, mixed content, viewport/mobile, redirect loops | Already covered by the existing Site audit (45 issue codes). Unchanged; the Visibility page links its findings by service page. |
| Core Web Vitals | Existing PageSpeed module, unchanged. |
| JavaScript rendering | Server-rendered HTML verified earlier today to contain the H1, navigation and JSON-LD without JavaScript. A real "Test live URL" still needs Search Console. |
| Not removed or changed | No noindex directive and no canonical was changed. The module recommends and explains; it never removes a noindex on its own. |

## 4. Social profile integration — Built and tested

Official profiles, exactly as given: `https://www.linkedin.com/company/cognicsa` and `https://www.instagram.com/cognicsa/`.

| Place | Before (live site, 10 Dec) | After (code, tested locally) |
|---|---|---|
| Footer | LinkedIn, Instagram (no trailing slash), **X and YouTube** | LinkedIn and Instagram only, exact URLs, `rel="me noopener noreferrer"` |
| Organization `sameAs` | the same four | the two official URLs |
| Contact page | no social links, no phone | "Follow Cognicsa" block, phone `+48 729 495 004`, "Bengaluru, India · Warsaw, Poland" |
| About page | no social links | "Working across India and Poland" with the two links |
| CMS → Settings → Social links | empty fields | official URLs shown as the defaults; a value typed there overrides the default in footer **and** `sameAs`; clearing it restores the official URL |
| Telephone | absent everywhere | footer, contact page and schema |

**The X (`x.com/cognicsa`) and YouTube (`youtube.com/@cognicsa`) links were removed from the code.** They were unverified placeholders already published on the live site. If those profiles exist, add them under CMS → Settings and they will appear in the footer and `sameAs`.

Social-sharing metadata: Open Graph and Twitter-card tags already exist on every page. No `twitter:site` handle was added because there is no verified X account.

## 5. Organization schema validation — Built and tested

One Organization node (`@id` `https://cognicsa.com/#organization`) is declared once in the site layout. The browser test counts exactly one on the homepage and checks: name `Cognicsa`, URL, logo (`ImageObject`), description, email, `telephone` `+48729495004`, `contactPoint` (customer service, English, India and Poland), `areaServed` `["IN","PL"]`, `address` as two city-and-country entries (Bengaluru, Warsaw — **no street address, no postal code**), `sameAs` the two profiles, and the three existing departments. The WebSite node refers to it by `@id`. Service pages now declare `areaServed` India and Poland.

**No LocalBusiness schema was added**: no verified street address or registration exists, and the brief says to add it only if the business qualifies with verified details.

Validation with Google's Rich Results Test or the Schema.org validator was not run (no access from this environment). Run it once after deployment.

## 6. Brand query performance

**Not measured** (no Search Console data access). Built and tested: a Brand search section reads the Search Console rows the existing sync already stores and reports, for the last 28 days against the 28 before: impressions, clicks, CTR and impression-weighted average position for `Cognicsa`, `Cognicsa software`, `Cognicsa AI`, `Cognicsa Bangalore` (also Bengaluru), `Cognicsa Poland` (also Polska) and `Cognicsa Warsaw` (also Warszawa), plus total branded versus non-branded and the top queries on each side. A search with no impressions is shown as "none", never as a number. Google omits anonymised queries; the page says so.

## 7. Non-branded keyword performance

**Not measured.** The same section shows non-branded impressions, clicks and the top non-branded queries. The overall organic CTR and average position come from the stored daily totals.

## 8. Service page SEO health

Coverage of the 16 service areas in the brief, computed from the site's actual pages (no invented claims):

| Result | Services |
|---|---|
| Has its own page (5) | Software Development; Artificial Intelligence Development; IoT and Embedded Systems; Digital Transformation; AI and Software Training |
| Mentioned inside other pages only (10) | Web and Mobile App Development; ERP and CRM; Machine Learning; Generative AI; AI Agents and Chatbots; AI Automation; Hardware Solutions; Enterprise Solutions; SaaS Product Development; Technology Consulting |
| Not covered anywhere (1) | Industrial Training and Internships |

This is the result read from the final build's Visibility page. A first version counted the Industrial Automation page as an "AI automation" page because the match term was too loose; it was tightened so the table does not over-claim. The page regenerates this table from the site's content.

**No new landing pages were created.** The brief allows new pages only where the content is genuinely useful and distinct, and I do not have verified scope, process or results for ERP/CRM, SaaS, machine learning, generative AI, agents or consulting that is not already on the existing pages. Creating them from keywords alone would be thin pages. For each "section only" service the page tells the team what is needed to justify a page.

For the page that covers each service the table shows Search Console clicks/impressions/position, GA4 sessions and key events, and the number of open site-audit issues. These are empty until the syncs have run in production.

## 9. Poland SEO readiness

| Item | Status |
|---|---|
| Honest on-page statement | About and Contact now state "Bengaluru, India and Warsaw, Poland". Meta descriptions of both name both locations. |
| Phone | `+48 729 495 004` published. |
| Keyword research | Seven Poland/Warsaw seed phrases from the brief and three brand phrases were added to the existing strategy seeds, so the existing keyword discovery, content-gap analysis and brief writer (Gemini, Groq, Tavily) include them. They have not been run (no AI keys in this environment). |
| Guardrail | The strategy guardrails now say: do not invent a Warsaw office address, registration, certifications, client references or local presence. |
| Not done, on purpose | No Warsaw street address, no LocalBusiness schema, no Polish-language pages, no per-city doorway pages. |
| **Please confirm** | The published hours (Monday–Friday 9:30–18:30 **IST**) sit beside a Polish phone number. Confirm the hours and time zone customers should see. "Bengaluru, India and Warsaw, Poland" is taken from your brief; confirm it is the wording you want. |

## 10. Social referral performance

**Not measured.** Built and tested: the existing GA4 sync now also stores LinkedIn and Instagram sessions by landing page (aggregates only, no user-level data; query strings are stripped). The page shows sessions, users, engaged sessions and key events per network, social landing pages, and enquiries the site recorded with a matching `utm_source` (counts only; no names or contact details). Enquiries that arrive from social with no campaign source are disclosed as "cannot be assigned", not guessed. The page also gives tagged links for the profile bios, for example `…/?utm_source=linkedin&utm_medium=social&utm_campaign=profile-bio`.

## 11. Fixes and features implemented

- Brand data: official social URLs, phone, locations in one place (`src/lib/site.ts`), CMS override (`src/lib/brand/profile.ts`).
- One Organization schema (`src/components/seo/org-schema.tsx`), social links component for footer, contact and about.
- Indexing diagnostics module: `src/lib/seo/indexing.ts`, `indexing-rules.ts`; page `/admin/seo/visibility`; additive migration `20261212090000_url_inspection_discovery`.
- Host/sitemap/robots consistency check with notification.
- Brand monitor (`brand.ts`, `brand-rules.ts`), service coverage and performance (`services.ts`), social referrals (`social.ts`, `social-rules.ts`), dashboard summary (`visibility.ts`) and a summary card on the SEO overview.
- Four scheduled workflows, off by default: `indexing_sync` (daily), `brand_query_analysis` (daily), `social_referral_report` (weekly), `service_page_analysis` (weekly). The last three use only stored data and no Google or AI quota. Content-opportunity research uses the existing weekly `content_gap_analysis`. Each run records a dated measurement so before-and-after comparisons are possible.
- Tightened `Inspect now` throttle to 10 per minute.

## 12. Pending actions (yours)

1. Deploy this branch, then run Admin → Settings → Integrations to confirm Google is connected (reconnect if the permission to submit sitemaps is missing) and that the selected property is the **Domain property for `cognicsa.com`** or the URL-prefix property `https://cognicsa.com/`.
2. In Search Console submit `https://cognicsa.com/sitemap.xml`, and use URL Inspection → Request indexing on `/` (the API cannot request indexing).
3. Open Admin → Visibility & brand, run **Run check now** and **Inspect now**, and act on the listed fixes. Enable the four new workflows under Automation.
4. Confirm the business hours/time zone and the "Bengaluru and Warsaw" wording. Add X/YouTube/Facebook profile URLs in CMS → Settings only if they exist.
5. Validate the Organization schema in Google's Rich Results Test.
6. If Cognicsa offers internships or industrial training, provide verified details so a real page can be written (the strategy guardrails forbid claiming free internships, VTU approval or placements without confirmation).
7. Use the tagged links when posting on LinkedIn and Instagram so referrals and enquiries can be attributed.

### Legitimate listings and partnerships to consider (suggestions only — nothing was created or contacted)

A complete LinkedIn company page and Instagram profile that link to the website; a Google Business Profile **only if** a verifiable physical location qualifies; established B2B directories and review platforms for software and AI vendors where Cognicsa has real clients who can leave genuine reviews; Polish and Indian industry associations and chambers of commerce for membership; university and training partners for the Academy. No purchased links, fake profiles, automated engagement or mass guest posts.

## 13. Configuration requirements

`NEXT_PUBLIC_SITE_URL=https://cognicsa.com` (must match the host that answers 200); Google connected with Search Console and GA4 properties selected; `CREDENTIALS_ENCRYPTION_KEY`, database and AI provider keys as before; `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` if verifying by HTML tag; for GA4 social reporting, GA4 must be receiving data from the site. No new environment variable is required.

## 14. Before-and-after measurements

Only what could be measured:

| Measure | Before | After |
|---|---|---|
| Profiles in `sameAs` / footer (live site vs code) | 4, two of them unverified | 2, both official |
| Telephone in schema, footer, contact page | none | present |
| Organization addresses | Bengaluru only | Bengaluru and Warsaw (city and country) |
| `areaServed` | India | India and Poland |
| Host/sitemap consistency check | manual | automated, dated, scheduled, with notification |
| Brand, non-brand, indexing, social, service figures for the real site | not available | **not yet measured**: the first dated measurement is recorded when the workflows run in production |

## Verification

| Suite | Result |
|---|---|
| Unit tests | 47 / 47 (10 new for diagnosis, host check, brand rules, social tagging) |
| New visibility browser suite | 74 / 74 |
| Existing e2e | 48 / 48 |
| Growth | 89 / 89 |
| Analytics | 88 / 88 |
| Admin | 71 / 71 |
| Google | 59 / 59 |
| AI | 77 / 77 |
| CMS | 125 / 125 |
| TypeScript | clean |
| ESLint on new files | 0 errors |
| Production build | succeeds (each suite builds it) |

Existing tests that I changed, and why:

- `tests/unit/ai-engine.test.ts`: the number of strategy areas is now 20 (Poland/Warsaw and brand were added on purpose).
- `tests/e2e/analytics.js`: the number of stored GA4 breakdown kinds is now 8 (`social` was added).
- `tests/e2e/growth.js`: the test now waits for the landing page to store its referrer before navigating. The old test raced hydration. I measured the same failure rate (6 of 12 runs) on the code **before** my changes, so this was an existing timing flake, not something I introduced. In real use it can only lose the referrer for a visitor who leaves a page within about a second of loading it.
- `tests/e2e/mock.js`: the stand-in Google now returns sitemap/referring-URL data and a LinkedIn/Instagram GA4 breakdown.

SEO engine isolation: the existing SEO files touched are additive only — new workflows in the scheduler and handlers, extra strategy seeds and a guardrail, a card on the overview, one navigation entry, two nullable columns, social breakdown in the GA4 sync, and sitemap/referring-URL capture in URL Inspection. Nothing was removed.

## What is not claimed

No claim that the homepage or any page is indexed, that Google has crawled the site, that rankings or traffic improved, or that Search Console is correctly configured in production. Those can only be confirmed in Search Console after deployment.
