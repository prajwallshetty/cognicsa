# Cognicsa SEO Engine — acceptance report

Scope of this pass: audit the existing SEO engine against the production-hardening brief, fix what was broken, and implement what was missing, inside the one existing Next.js application (one Prisma schema, one database, one deployment). The public website was not changed except for one tracking fix (see "What was broken").

**Read this first.** This environment has **no Google, PageSpeed, AI-provider or keyword-provider credentials**. Everything that talks to Google was verified against a **local stand-in server** (`tests/e2e/mock.js`) that imitates Google's response shapes. That proves this application's behaviour (what it sends, how it stores, labels and refuses things), **not** that Google's live APIs will answer the same way. Real-API verification is on the checklist below and has not been done.

## Integration status

Status vocabulary (also used by the in-app audit at `/admin/seo/integration-audit`): *verified* = a real call or real data proves it; *configured* = set up but unproven; *partial*; *not implemented*; *failing*; *needs credentials/authorization*.

| Integration | Status | Verification done | Remaining work |
|---|---|---|---|
| Google OAuth | Implemented. **Live verification needs credentials** | Connect, callback, token exchange, refresh, disconnect/reconnect, consent-scope handling, revoked-token failure path: all against the stand-in | Create the OAuth client; a person approves the consent screen; confirm against real Google |
| Google Search Console (data) | Implemented. Needs authorization | Property discovery/selection, daily + query/page + country/device sync, error recording: stand-in | Authorize; run a real sync |
| URL Inspection | **New.** Needs authorization | Verdict, coverage, canonicals, last crawl, history, out-of-property refusal, quota error: stand-in | Real inspection of a live URL |
| Sitemap management | **New.** Needs authorization **and re-consent** | List, submit, read-back confirmation, "accepted but unconfirmed" path, read-only-consent refusal: stand-in | Reconnect Google once (new write scope), submit the real sitemap |
| Google Analytics 4 | Implemented. Needs authorization | Property selection, daily/page/breakdown/realtime sync: stand-in | Authorize; run a real sync |
| Google Tag Manager | Implemented (consent-gated). **Cannot be verified from a server** | Loader logic, duplicate prevention (unit-tested) | Set `NEXT_PUBLIC_GTM_ID`, rebuild, check in GTM Preview |
| Meta Pixel | Implemented (consent-gated). **Cannot be verified from a server** | Loader logic | Set `NEXT_PUBLIC_META_PIXEL_ID`, rebuild, check with Pixel Helper |
| Google Ads tag | **Not implemented** | — | Add inside GTM if you run Ads |
| Sitemap (`/sitemap.xml`) | Verified | Fetched live by the audit and the crawler | — |
| Robots.txt | Verified | Fetched live; references the sitemap; blanket-disallow detection | — |
| Technical SEO crawler | Verified (extended this pass) | Full crawl in the e2e suite; health score; new checks | Real-site crawl after deploy |
| PageSpeed Insights / Core Web Vitals | **New.** Works keyless; key recommended | Lab vs field separation, URL vs whole-site field data, no-field-data and API-failure states: stand-in | Add `PAGESPEED_API_KEY`; a real run |
| Keyword research | Implemented earlier. Needs provider keys | Prior suites (stand-in) | DataForSEO key for volume/difficulty (otherwise shown as "not available", never estimated) |
| AI SEO Brain | Implemented earlier | Prior growth suite (93→89 checks after the passkey migration) | An AI provider key |
| Content management | Implemented earlier. Human approval required to publish | Prior suites | — |
| Internal linking | Implemented earlier | Prior suites | — |
| Automation scheduler | Verified (extended this pass) | Dedupe, locking, retry/backoff, env guardrails, new interval cadence | Point the host's cron at `/api/cron/tick` |
| Structured data | Partially implemented | Site emits valid JSON-LD; crawler checks syntax and required fields | See "Not implemented" |

## 1. What was already working
Original website restored and untouched; admin panel behind a passkey; Search Console and GA4 sync with dashboards; keyword research and clustering; AI drafting with mandatory human review; internal link suggestions; the growth engine (detectors, action queue, experiments, content refresh, competitor monitoring with private-host refusal); a Postgres-backed job queue with locking, idempotency, retries, backoff and failure alerts; environment guardrails (`SEO_*`); enquiry capture; consent-gated GA4/GTM/Meta tags.

## 2. What was broken
- **All four e2e suites** signed in through the setup page and e-mail login that the passkey commit removed. Migrated to the passkey; role-switching checks were dropped because only one account can sign in now.
- **Duplicate tracking.** With both a GTM ID and a GA4 ID set, the site loaded GTM *and* a direct GA4 tag and sent each event to both `dataLayer` and `gtag`: a GTM container containing a GA4 tag would count everything twice. Now one destination only (GTM wins; direct GA4 only without GTM). Unit-tested.
- The Environment page omitted several variables you listed, and wrongly said `GROQ_API_KEY`/`GEMINI_API_KEY` were unused.
- Schedules could only be daily/weekly/monthly, so "every 30 minutes" and "every 6 hours" were inexpressible.
- The crawler had no mixed-content, heading-hierarchy, viewport, oversized-image, external-link, pagination or redirect-loop checks, and no health score.

## 3. What was newly implemented
- **Search Console tools** (`/admin/seo/search-console`): URL Inspection with stored history; sitemap list/submit/status. A submission is reported as successful **only if Google's own record shows a submission time afterwards**; otherwise the page says it was accepted but not confirmed. URL Inspection is a read: it never requests indexing (the API has no such method).
- **Core Web Vitals** (`/admin/seo/performance`): PageSpeed Insights with *lab* (Lighthouse) and *field* (real users, 28 days) stored and shown separately, field scope labelled URL vs whole-site, INP shown as field-only, missing data left missing; weekly scan workflow.
- **Crawler**: redirect loops, HTTPS, viewport, mixed content, heading skips, images over 500 KB, pagination links, external broken links (only clearly dead targets: 404/410/5xx/DNS; sites that block bots are "unverified", not "broken"). **Technical health** = share of crawled pages with no critical/high issue; `null` (no score) when nothing was crawled.
- **Interval schedules**: `INTERVAL` cadence (min 15 min). New-row defaults follow your plan: integration health 30 min, Search Console and GA4 sync 6 h, crawl / keyword scoring / content-refresh daily, linking weekly, report monthly. Existing rows keep their stored schedule until saved (the page flags this).
- **Integration audit** (`/admin/seo/integration-audit`): live checks, six statuses, evidence, last success, last error, what is missing, corrective action; stored with its time. A set environment variable never produces "verified".
- **Tracking diagnostics** (`/admin/seo/tracking`): configured IDs, double-count warnings, the site's events compared with what GA4 actually reported, and the enquiry funnel from this site's own database.
- Environment page now lists every variable in the brief; `.env.example` updated.

## 4. What requires credentials
`GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`; an AI key (`GROQ_API_KEY`, `GEMINI_API_KEY`, or one saved in Integrations); optional `DATAFORSEO` and `TAVILY` keys; optional `PAGESPEED_API_KEY`; `CRON_SECRET`; `NOTIFY_EMAIL_TO` + `RESEND_API_KEY` or `NOTIFY_WEBHOOK_URL`; tracking IDs (build-time).

## 5. What requires manual Google authorization
1. A person clicks **Connect Google** and approves the consent screen. 2. **An already-connected account must click "Reconnect Google" once**: sitemap submission needs the read/write Search Console scope, and earlier connections only granted read access. Until then the page says so and refuses to submit. 3. Google documents that OAuth apps left in *Testing* status have refresh tokens that expire after 7 days, and that sensitive scopes need app verification for public use; publish/verify the app for production.

## 6. What still needs verification (not done)
Everything under "Google" against the **real** APIs; PageSpeed against the real API; the production deployment itself (cron reaching `/api/cron/tick`, `NEXT_PUBLIC_SITE_URL`, HTTPS); GTM/Pixel firing in a browser; notification delivery; a crawl of the deployed site. The integration audit page will show each as verified once the credentials exist and you press **Run live checks**.

## 7. Production deployment checklist
- [ ] `DATABASE_URL` (+ `DIRECT_URL` behind a pooler), `CREDENTIALS_ENCRYPTION_KEY` (back it up; never rotate without migrating stored credentials), `ADMIN_PASSKEY`, `CRON_SECRET` set. 
- [ ] `npm run db:migrate` (applies only the two new additive migrations; never `migrate reset`).
- [ ] `NEXT_PUBLIC_SITE_URL` is the https production origin.
- [ ] Cron calls `/api/cron/tick` every 5–15 minutes with the bearer secret.
- [ ] Google OAuth client created, redirect URI registered, app published/verified; Connect (or Reconnect) Google; select properties.
- [ ] Open **Integration audit** → *Run live checks*; resolve every *failing* row.
- [ ] Submit the sitemap under **Search Console tools** and confirm Google's record shows it.
- [ ] Enable the automations you want (all start off). Mode stays Hybrid unless you choose otherwise.
- [ ] Tracking: decide GTM *or* direct GA4; do not add a Meta Pixel tag in GTM if `NEXT_PUBLIC_META_PIXEL_ID` is set; rebuild after changing `NEXT_PUBLIC_*`.

## 8. Database migration summary
Both migrations are additive and were checked for drift against the schema; neither drops, alters or rewrites existing data:
- `20261208090000_url_inspection_pagespeed`: creates `UrlInspection` and `PageSpeedRun`.
- `20261208100000_automation_interval`: adds nullable `Automation.everyMinutes`.

## 9. Test results (this session, final code)
| Suite | Result |
|---|---|
| Unit | 10 / 10 |
| e2e (original site + SEO Engine) | 45 / 45 |
| growth | 89 / 89 |
| analytics | 88 / 88 |
| admin | 71 / 71 (re-run on final code) |
| google (new: Search Console tools, PageSpeed, crawler, intervals, tracking, audit) | 59 / 59 (re-run on final code) |
| `tsc`, `eslint` | 0 errors (5 pre-existing warnings) |
| `next build` with no `DATABASE_URL` | passes |

Note: the e2e, growth and analytics suites last ran just before the final edit to the Environment page's variable list and `.env.example`; that change only adds rows to a list and is covered by the admin and google suites, which did run on the final code. Counts are lower than in the previous report because role-switching checks cannot exist under single-passkey sign-in.

## 10. Known limitations and what is **not** implemented
Be aware of these against the brief:
- **On-page editor is partial.** Title, meta description and JSON-LD overrides (with revisions and approval) exist. **Not implemented:** editing canonical, robots directives, Open Graph / Twitter metadata and image, H1 and heading structure, image alt text, or a social-preview panel.
- **Structured data is partial.** The site emits Organization, EducationalOrganization, WebSite, Course, CourseInstance, Service, BreadcrumbList, FAQPage, Article and BlogPosting; the crawler checks JSON syntax and required fields. **Not implemented:** a dedicated Structured Data page, conflicting-duplicate detection, Google Rich Results validation. Person/Product/LocalBusiness are not emitted because no page honestly describes them; no reviews or ratings are generated.
- **Search Console dashboard**: presets are Today/Yesterday/7/30/90 days/this month/last month/custom. The 28-day/3/6/12-month presets and the *search appearance* dimension are not implemented; syncs default to 28 days of history.
- **GA4 funnel**: consultation, application and generic CTA events are not tracked because those separate actions do not exist on the site.
- **Core Web Vitals** are measured for six key pages on a schedule (or any page on demand), not every page. Mobile usability is only the viewport indicator.
- **Job cancellation** is not implemented. Retry, backoff, dedupe, locking and alerting are.
- **Serverless hosts** may cut `/api/cron/tick` off at 300 s; a weekly PageSpeed scan of six pages and a long crawl can approach that. Stale jobs are re-queued automatically, but a persistent worker is more reliable.
- Google API 429s are shown to the admin and retried by the job queue's backoff; there is no per-API token-bucket limiter.
- **No role-based sign-in**: the passkey signs in one Super Admin. The role matrix still exists in code but cannot be exercised through the UI.
- Existing automation rows keep their old schedule until saved; Hybrid (autonomy mode 2) remains the default.
