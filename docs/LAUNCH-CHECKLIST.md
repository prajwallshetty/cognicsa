# Launch checklist — Cognicsa website, admin panel and SEO Engine

The public website is the original Cognicsa site (see `README.md` for content that still needs confirming). This
checklist covers deploying it together with the admin modules.

## A. Website
- [ ] Items in README → *Content that needs confirming before launch* resolved (contact details, legal pages, products)
- [ ] Form delivery configured (`RESEND_*` or `ENQUIRY_WEBHOOK_URL`) and a real test submission received from each form
- [ ] `NEXT_PUBLIC_SITE_URL=https://cognicsa.com` in production, **and the hosting platform serves that same host** (apex primary, `www` redirecting to it). A mismatch makes every canonical and sitemap URL a redirect and Google reports "URL is unknown"

## B. Deploy
- [ ] Deploy the repository root (one app) to the host; HTTPS
- [ ] `npm run db:migrate` run against the production database (applies pending migrations only; never resets)
- [ ] The legacy admin redirects (`/academy/admin*`, `/academy/api/*`) return 308; `/academy`, `/academy/programmes/*` and `/academy/workshops/*` return 200

## C. Verify on the live host
- [ ] Every URL in `/sitemap.xml` returns 200 on the canonical host; `/robots.txt` disallows only `/admin` and `/api`
- [ ] Pages look and behave as before (home, Technologies, Academy, Innovations, About, Contact) on mobile and desktop
- [ ] View-source: one `<h1>`, canonical, OG/Twitter and JSON-LD on key pages
- [ ] `/admin` is reachable, shows the sign-in page, and sends `X-Robots-Tag: noindex`

## D. Search Console and analytics
- [ ] Verify the property in Google Search Console; submit `https://cognicsa.com/sitemap.xml`
- [ ] Analytics ID configured if wanted (see `.env.example`); nothing loads before consent where the banner applies

## E. Blog
- [ ] First articles written or reviewed by a person before publishing (no invented facts, fees or outcomes)
- [ ] Decide where the website links to `/blog` (it is intentionally not added to the navigation)

## F. SEO Engine (admin)
- [ ] PostgreSQL provisioned; `DATABASE_URL`, `CREDENTIALS_ENCRYPTION_KEY` (backed up securely), `ADMIN_SETUP_TOKEN`, `CRON_SECRET` set; `npm run db:migrate` run
- [ ] First Super Admin created at `/admin/setup`; `ADMIN_SETUP_TOKEN` then removed; strong unique passwords for every user
- [ ] Groq API key added (Settings → Integrations → Groq) and *Test connection* passes; models chosen for research/writing/audit; monthly limit and model prices entered
- [ ] Optional: DataForSEO (keyword volume/difficulty) and Tavily (sources for articles) connected
- [ ] Google OAuth client created; redirect URI `https://cognicsa.com/api/google/callback`; account connected; Search Console and GA4 properties selected; first syncs succeed
- [ ] Click *Reconnect Google* once so the consent includes sitemap submission; submit the sitemap under **Search Console tools** and confirm Google's record shows it
- [ ] **Integration audit** → *Run live checks*: every row is verified, or its remaining step is understood
- [ ] `PAGESPEED_API_KEY` set (optional); first Core Web Vitals measurement run
- [ ] Tracking: GTM *or* direct GA4 (not both); no Meta Pixel tag inside GTM if `NEXT_PUBLIC_META_PIXEL_ID` is set; **Tracking** page shows no warnings
- [ ] Cron calling `/api/cron/tick` every 5–15 minutes returns 200 (`{"skipped":true}` between `SEO_AUTOMATION_INTERVAL_MINUTES` windows is normal)
- [ ] Server guardrails decided and set: `SEO_AUTOMATION_ENABLED`, `SEO_AUTOMATION_INTERVAL_MINUTES`, `SEO_AUTOMATION_MODE`, `SEO_MAX_CONCURRENT_JOBS`, `SEO_MAX_RETRIES`, `SEO_JOB_TIMEOUT_SECONDS`, `SEO_DAILY_TOKEN_LIMIT`, `SEO_MONTHLY_BUDGET_USD`, `SEO_MAX_DRAFTS_PER_WEEK`; *Run validation* on `/admin/settings/environment` shows them all valid
- [ ] Model prices entered in the AI Control Centre, so the monthly USD budget counts every call
- [ ] If `DATABASE_URL` uses a pooler: `DIRECT_URL` set to the direct connection before `npm run db:migrate`
- [ ] Automations enabled deliberately (all start off); weekly draft count chosen; failure notifications (`NOTIFY_*`) verified with a forced failure
- [ ] First crawl run; critical/high issues triaged; proposed title/description fixes reviewed before approval
- [ ] A human reviews every AI draft before publishing (check facts, claims, fees, outcomes; no guarantees) and sets the reviewer
- [ ] `robots.txt` references the sitemap and disallows `/admin`
- [ ] `/admin` returns `noindex` and is not in any sitemap

## G. SEO Growth Engine
- [ ] `npm run db:migrate` applied the growth migrations (`growth_engine`, `job_dedupe`, `job_type_lock`)
- [ ] Autonomy mode chosen deliberately (default Mode 2); Mode 3 kinds left unticked until the team trusts the recommendations
- [ ] Enable `daily_monitor` and `measure_results` (and `gsc_sync`/`ga4_sync` before them); later `keyword_scoring`, `content_refresh_scan`, `competitor_scan`
- [ ] Per-run AI cap and monthly AI limits set; model prices entered so spend is shown
- [ ] GA4: key events configured (`generate_lead`, `counselling_request`) so low-conversion detection uses page-level data
- [ ] Enquiry email/webhook template shows the `reference` field; staff know to mark QUALIFIED / ADMITTED / LOST on the Growth dashboard
- [ ] Competitor domains added (only sites you are comfortable crawling politely; robots.txt is respected)
- [ ] The person approving article refreshes has `content.publish` and checks each diff for factual changes
- [ ] Review measured results monthly; treat results as association, not proof, and expect INCONCLUSIVE on low-traffic pages

## H. Analytics dashboard
- [ ] `npm run db:migrate` applied `analytics` (adds `Ga4Dim`, `GscDim`, lead UTM/hash columns)
- [ ] Google connected; ran **Sync now** once with “Back-fill 16 months” so history and breakdowns exist
- [ ] GA4 key events marked: `whatsapp_click`, `generate_lead`, `counselling_request`, `workshop_enquiry`
- [ ] Staff know to update each enquiry’s status (COUNSELLING → REGISTERED → ADMITTED / LOST); admission figures depend on it
- [ ] Team understands GA4 counts only consenting visitors, and Search Console clicks are a different measure
- [ ] Only SEO Managers/Super Admins have `analytics.manage` (exports, sync, status changes); login history is Super Admin only
- [ ] Campaign links use `utm_source`, `utm_medium`, `utm_campaign`
- [ ] `CREDENTIALS_ENCRYPTION_KEY` is set and stays stable: it also keys the repeat-enquiry hash (changing it makes older submissions look unique)

## I. Admin access and configuration
- [ ] `https://<host>/admin` shows the sign-in page; unauthenticated `/admin/dashboard`, `/admin/seo`, `/admin/analytics`, `/admin/settings/*` all redirect to it
- [ ] `/admin/settings/environment` shows no *Required and missing* variables and *Run validation* passes
- [ ] Dashboard shows PostgreSQL and Prisma connected and no pending migrations
- [ ] Google OAuth client saved (or env vars set), redirect URI from the Integrations page registered in Google Cloud
