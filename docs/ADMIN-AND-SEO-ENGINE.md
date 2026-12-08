# Cognicsa website: Admin panel, SEO Engine, blog & Analytics

One Next.js application (the repository root) serves the **Cognicsa website** and, behind a login, the **Admin Panel**,
the **SEO Engine** and **Analytics**. There is one `package.json`, one Prisma schema/client/migration history, one
PostgreSQL database (`DATABASE_URL`), one `.env`, and one deployment.

The public website is the original Cognicsa site (restored from commit `ba75c16`, see `WEBSITE_RECOVERY_REPORT.md`).
The admin modules manage it; they do not replace or restyle any of its pages.

| Area | URL | Code |
|---|---|---|
| Website | `/`, `/technologies/*`, `/academy`, `/academy/programmes/*`, `/academy/workshops/*`, `/innovations`, `/about`, `/contact`, `/privacy`, `/terms` | `src/app/(site)` (own root layout), `src/components`, `src/lib/content`, `src/lib/site.ts`, `src/lib/routes.ts` |
| Blog (articles from the admin panel) | `/blog`, `/blog/{slug}` | `src/app/(site)/blog`, `src/lib/blog`, `src/components/blog` |
| Admin login / dashboard | `/admin`, `/admin/dashboard` | `src/app/admin` (own root layout), `src/components/admin` |
| SEO Engine | `/admin/seo`, `/admin/seo/{keywords,content,audit,automations,links,optimizer,reports,growth,…}` | `src/app/admin/(panel)/seo`, `src/lib/seo`, `src/lib/services/growth` |
| Analytics | `/admin/analytics` | `src/app/admin/(panel)/analytics`, `src/lib/analytics`, `src/components/analytics` |
| Settings / integrations / environment | `/admin/settings`, `/admin/settings/integrations`, `/admin/settings/environment` | `src/app/admin/(panel)/settings` |
| API | `/api/admin/*`, `/api/cron/tick`, `/api/google/{connect,callback}` | `src/app/api` |

Shared code: `src/lib/prisma.ts` (the only Prisma client), `src/lib/auth`, `src/lib/credentials.ts`, `src/lib/crypto.ts`,
`src/lib/integrations/{google,ai}`, `src/lib/services/{jobs,growth,system}`.

**Separation.** `src/app/(site)/layout.tsx` and `src/app/admin/layout.tsx` are separate root layouts, so the admin never
renders the website's header, footer, intro screen or analytics, and the website carries no admin code or links.
`robots.txt` disallows `/admin` and `/api`; admin responses also send `X-Robots-Tag: noindex` and `Cache-Control: no-store`.

**Legacy URLs.** Some builds mounted the admin under `/academy/admin`; `next.config.ts` permanently redirects
`/academy/admin*` and `/academy/api/*` to `/admin*` and `/api/*`, and `/admin/seo/automation` to `/admin/seo/automations`.
The website's own `/academy`, `/academy/programmes/*` and `/academy/workshops/*` pages are untouched.

## Run

```bash
npm install                   # also runs `prisma generate`
cp .env.example .env.local    # fill in what you have
npm run db:migrate            # prisma migrate deploy — applies pending migrations, never resets data
npm run dev                   # http://localhost:3000
npm run build && npm start
npm test                      # unit tests
npm run test:e2e              # four Playwright suites (see tests/e2e/run.sh)
```

The website does not need the database. Without one (or with one that is unreachable or not yet migrated), the build
and every public page work exactly as the original site; there are simply no articles or SEO overrides, and `/admin`
explains what to configure.

## How the SEO Engine sees the website

- **Pages**: `src/lib/routes.ts` (the sitemap's list) plus published articles. `src/lib/seo/inventory.ts` reads each
  page's live title, meta description and main text (from `AUDIT_BASE_URL`, default `NEXT_PUBLIC_SITE_URL`), cached for
  a few hours. **Add a page to `routes.ts` and it is in the sitemap and the SEO Engine.**
- **Offerings**: `src/lib/seo/catalogue.ts` derives the Academy programmes/workshops and Technologies capability pages
  from the original content modules (`src/lib/content/{academy,programmes,technologies}.ts`). Articles point readers to
  one of them; keyword mapping, internal-link suggestions and analytics use them.
- **Titles and descriptions**: every original page keeps its metadata in code and wraps it with `withSeoOverrides`
  (`src/lib/seo/page-metadata.ts`). An approved SEO proposal, CTR fix or title experiment stores a `PageOverride`, which
  replaces only the `<title>`/description (and their Open Graph/Twitter copies). With no override the page's metadata
  is byte-for-byte the original.
- **Internal links** are placed in blog articles only; the website's other pages are written in code and are never rewritten.
- **Sitemap / robots**: `src/app/sitemap.ts` lists `routes.ts` and, once any exist, `/blog` and published articles.
  `src/app/robots.ts` allows everything except `/admin` and `/api`. The audit crawler checks both.

## Blog

The original website had no blog. Articles are created, reviewed and published under **SEO Engine → Content**
(`/admin/seo/content`) and appear at `/blog/{slug}` using the website's own `PageHero`, breadcrumbs, `CtaBand` and type
styles, with `BlogPosting`/`FAQPage` structured data. `/blog` lists them and is `noindex` while empty. The blog is
not added to the navigation; link to it from wherever you choose. Publishing or unpublishing refreshes the pages and
the sitemap immediately (`updateTag("posts")`).

## Enquiries

The original forms (`src/lib/enquiry`) are unchanged for visitors. When a database is configured, each delivered
enquiry also creates an anonymous `Lead` (reference, form kind, programme chosen, page, channel, campaign; no name,
e-mail or phone), and the reference is included in the delivered enquiry so staff can record outcomes in the admin.

## 21st.dev

`21st.dev` and the shadcn registry were unreachable from the build environment, so equivalent components were built natively on the same stack (spotlight cards, text reveals, accordion, sheet nav, bento/timeline sections).

---

# SEO Engine (admin control centre)

Log in at **`/admin`**. You land on **`/admin/dashboard`**, with the SEO Engine at `/admin/seo`, analytics at `/admin/analytics`, and settings at `/admin/settings` (Integrations and Environment). Everything below is real: figures come from your connected accounts, and anything not connected is labelled *unavailable* — nothing is estimated or demo data.

| Area | What it does | Needs |
|---|---|---|
| **Overview** | Clicks, impressions, CTR, position, organic sessions, key events, top queries/pages, declining pages, audit health, pending approvals, AI spend, integration status | Search Console / GA4 for traffic figures |
| **Settings → Integrations** (was “AI control centre”) | Groq (recommended) / OpenAI / Claude / Gemini keys (encrypted), default provider, model per task (research · writing · audit), max tokens, monthly spend/token limits, usage and cost, connection tests | A provider key. Cost is calculated only for models whose price you enter |
| **Keywords** | Seeds → AI-expanded related terms, intent, clusters, coverage vs. existing pages, cannibalisation, target-page mapping, planned blog topics, Search Console performance per keyword | LLM key. **Volume/difficulty only if DataForSEO is connected** — otherwise “not available” |
| **Content** | AI pipeline: research → outline → write → titles/meta → FAQs → structured data → internal links → image prompt/alt → quality checks → *review queue*. Edit with revisions, assign editors, approve, publish, unpublish. **Never auto-publishes.** Weekly draft count is configurable (0 pauses) | LLM key. Tavily for sources (without it drafts are flagged *unsourced*) |
| **Site audit** | Crawler: metadata, duplicate titles/descriptions, H1, broken links, redirect chains, canonicals, indexability, alt text, sitemap, robots, structured data, slow pages, orphan pages. Each issue has URL, severity, explanation, fix; title/description fixes are proposed for approval | Nothing (crawls your site) |
| **Page optimizer** | Paste a website URL → live on-page analysis + AI proposal; edit, then approve to apply the new title/description to the live page. Revert any time | LLM key |
| **Internal links** | Contextual link suggestions between pages/articles; edit anchor, approve or reject; approved links appear on the live page | – |
| **Integrations** | Google OAuth (read-only Search Console + GA4 scopes), property pickers, last sync, errors, DataForSEO/Tavily status | Google OAuth client |
| **Automation** | 13 workflows (daily/weekly/monthly), enable/disable, hour/day, run now, job history with logs, automatic retries with backoff, failure notifications | `CRON_SECRET` + a cron caller |
| **Reports** | PDF and CSV for any date range; monthly report automation | – |
| **Users** | Super Admin · SEO Manager · Content Manager · Editor (matrix in `src/lib/auth/permissions.ts`) | – |
| **Activity** | Notifications + audit log of every change | – |

## First-time setup

1. **Database** — create PostgreSQL, then:
   ```bash
   export DATABASE_URL=postgresql://…  CREDENTIALS_ENCRYPTION_KEY=$(openssl rand -base64 32) ADMIN_SETUP_TOKEN=$(openssl rand -hex 16) CRON_SECRET=$(openssl rand -hex 16)
   npm run db:migrate
   ```
   Keep `CREDENTIALS_ENCRYPTION_KEY` safe and **never change it** once keys are saved.
2. **Create the Super Admin** — open `/admin`; you are sent to `/admin/setup` (needs `ADMIN_SETUP_TOKEN`). Afterwards remove that variable.
3. **Connect an LLM** — *Settings → Integrations* → paste a key → *Save & test*; choose models for research/writing/audit; set a monthly limit; enter model prices for cost tracking.
4. **Connect Google** — Google Cloud Console → create an OAuth client (*Web application*), enable *Search Console API*, *Google Analytics Data API*, *Google Analytics Admin API*; add redirect URI `https://cognicsa.com/api/google/callback`; set `GOOGLE_CLIENT_ID/SECRET`. In *Integrations* click **Connect Google account** (use an account with access to the Search Console property and GA4 property), pick the properties, run the first syncs. Search Console data is filtered to `cognicsa.com/academy/` pages.
5. **Scheduler** — call the tick endpoint every 5–15 minutes (system cron, GitHub Actions, your host's cron):
   ```bash
   curl -fsS -H "Authorization: Bearer $CRON_SECRET" https://cognicsa.com/api/cron/tick
   ```
   Then enable workflows under *Automation* (all start **off**; times are UTC).
6. **Daily use** — Keywords → *Discover* → *Plan topics*; Content → *Draft*; review/edit → *Approve & publish*; Site audit → *Run crawl*; Page optimizer → analyse, edit, approve; Overview → monitor.

## Using Groq

Groq is the primary LLM provider. Create a key at console.groq.com → API Keys, then paste it under **Settings → Integrations → Groq → Save & test**. The test lists your available models; speech and safety models are hidden. If no provider was configured yet, Groq becomes the default and every task (research, writing, audit) uses the first available of `llama-3.3-70b-versatile`, `openai/gpt-oss-120b`, `moonshotai/kimi-k2-instruct`, `openai/gpt-oss-20b`, `llama-3.1-8b-instant`. You can choose a different model per task afterwards. Groq uses the OpenAI-compatible endpoint `https://api.groq.com/openai/v1` (override with `GROQ_BASE_URL`), with JSON mode for structured outputs. To track cost, enter Groq's per-model prices under *Model prices*. Long-article writing benefits from a larger model and a higher *max output tokens* (e.g. 6000+); check your Groq plan's rate limits, because the daily SEO Brain run makes up to *AI calls per daily run* requests.

## How changes reach the public site

Published articles, approved page titles/descriptions and approved internal links are stored in PostgreSQL and read by the public pages through tagged caches (`posts`, `seo-overrides`, `links`). Publishing/approving calls `updateTag`, so changes appear within a couple of seconds, with a short cache lifetime as a safety net. Without `DATABASE_URL` the public site serves only its built-in content and the build still succeeds.

## Security model

- Passwords: scrypt. Sessions: random 256-bit token in an httpOnly, SameSite=Lax cookie (path `/`), stored only as a SHA-256 hash. Login is rate-limited.
- API keys and the Google refresh token: AES-256-GCM at rest, decrypted server-side only, never sent to the browser (only the last 4 characters are shown).
- Every server action re-checks the signed-in user's role; pages redirect when the role lacks access. Admin responses are `noindex` and `no-store`; `/admin` is disallowed in `robots.txt`.
- The optimizer only fetches pages of this site (no arbitrary URL fetching).
- The audit log records sign-ins, credential changes, publishing, approvals, user changes and downloads.

## Hosting

A single deployment serves every route above on `https://cognicsa.com`. Set `NEXT_PUBLIC_SITE_URL=https://cognicsa.com`; the crawler can use `AUDIT_BASE_URL` if the server cannot reach its own public URL. There is no `basePath`, no `NEXT_PUBLIC_BASE_PATH` and no `ACADEMY_ORIGIN` proxy any more.

Known behaviour: the first request for a non-existent slug under a dynamic route can return HTTP 200 with the "Page not found" page (Next.js streaming) and `noindex`; later requests return 404.

# SEO Growth Engine (admin → Growth engine)

A continuously running, data-driven improvement loop on top of the SEO Engine. It optimises for useful content, visibility and real enquiries, not article volume. Code: `src/lib/growth/`, UI: `/academy/admin/seo/growth`.

## The loop

`MONITOR → ANALYSE → IDENTIFY → PRIORITISE → GENERATE → VALIDATE → APPROVE → IMPLEMENT → MEASURE → LEARN`, run by the server-side `daily_monitor` workflow (`runDailyMonitor` in `brain.ts`), idempotent per day. It writes **today's action plan** (`SeoPlan`).

| Stage | What happens |
|---|---|
| Monitor | Re-syncs Search Console/GA4 if older than 20h; notes failed jobs and missing data sources |
| Analyse / Identify | `detect.ts`: deterministic detectors (no LLM) over Search Console rows, GA4 page data, the latest crawl, the content inventory, keyword DB, link suggestions and enquiry records |
| Prioritise | `actions.ts › ingest`: priority = size × confidence × learned weight ÷ difficulty. Idempotent (`dedupeKey`); a rejected item is not re-proposed for 8 weeks |
| Generate / Validate | Mode ≥2: the LLM prepares the artifact (new title/description, refreshed article, planned topic, page recommendations). Rule checks then run: length, unsupported claims, query wording, content retention and article quality. Capped per run |
| Approve | A person approves, edits, rejects or postpones each item |
| Implement | Execute: starts a title/description experiment, approves links, creates a **draft** (never publishes), or applies an approved article revision. Every implementation can be rolled back |
| Measure | `measure.ts`: once the success-metric window plus a 3-day Search Console lag has passed, the result is compared with the rest of the site as a control |
| Learn | `learning.ts`: per-type success rate from conclusive, unconfounded results adjusts future priority (×0.7–1.3) and confidence. It needs at least 3 results per type |

**Opportunities detected:** rising queries; high impressions with low CTR (compared with *your own* CTR at that position; a fixed rule is used and labelled when there is not enough data); declining pages and visibility; pages ranking for queries they don't answer; uncovered topics (from real queries and keyword-DB gaps); cannibalisation; pending internal links; orphan pages; critical/high crawl issues; and pages with organic traffic but few enquiries (GA4 key events by page, otherwise enquiry records). Nothing is estimated without data. Every action carries its evidence and a provenance label: **measured**, **third-party estimate** (DataForSEO only), **AI recommendation** or **rule-based**.

**Each action shows** title, URL, reason, supporting data, priority, estimated impact (and its basis), confidence (and why), difficulty/risk, suggested solution, approval requirement, status and success metric. **Approve / Reject / Postpone / Execute / Roll back** are available, and every decision is audit-logged.

## Measuring results honestly

`metrics.ts › measureEffect` compares the page or query **before vs after** the change, and the **rest of the site over the same periods** as a control (difference-in-differences style). This adjusts for seasonality and site-wide demand. A change is only called IMPROVED or WORSENED if the gap to the control-adjusted expectation exceeds a noise threshold (Poisson/binomial) and a minimum relative size. Other changes on the same page in the window are listed as confounders, and too little data gives INCONCLUSIVE. Results are presented as **association, not proof of causation**. The test suite checks that a site-wide rise is *not* credited to a change.

## Experiments

Titles, descriptions and internal links are applied automatically with rollback. Headings, structure and CTA placement are recorded as manual changes. The original, variant, start date, evaluation period and results are stored. Only one experiment runs per page at a time.

## Content refresh

The weekly `content_refresh_scan` inspects published articles for: age, broken external references, broken internal links, thin/short sections, weak headings, missing examples, missing link to the related programme/service pages, course facts that disagree with `courses.ts`, and real search queries the article does not answer. *Generate revision* asks the LLM to **preserve** existing content. The revision is validated (word/paragraph retention plus quality checks) and enters the approval queue with a line diff. Approving and executing changes to a live article need the `content.publish` permission. Built-in articles are copied into the CMS on first change, and before/after revisions are stored. Rollback creates a new revision.

## Competitor intelligence

Add competitor domains under *Competitors*. The weekly `competitor_scan` respects `robots.txt` and reads the public sitemap. It stores **only URL, title, meta description and H1/H2 headings** (never body text), with a polite delay. It reports new and removed pages, site structure and course pages. The LLM then suggests topic gaps in its own words, never copying. These are queued as **low-confidence AI recommendations**. Private or internal hosts are refused, and every redirect hop is re-checked.

## Keyword opportunity score

`keyword_scoring` (weekly) scores 0–100 from relevance (rule), demand (Search Console impressions = measured, or DataForSEO volume = third-party), intent (AI), conversion potential (an explicit assumption), current ranking (measured), competition (third-party) and existing coverage (rule). Missing inputs are **omitted, not guessed**, and the weights are renormalised. The UI shows each component's provenance and the share that is measured.

## Enquiries and admissions

Each enquiry creates a `Lead` record with **no personal data**: a reference such as `L-1A2B3C4D`, the form kind, course, page and channel (organic/other/unknown, from the first referrer *hostname* of the session). The reference is added to the delivered email or webhook, so staff can mark the outcome (NEW → COUNSELLING → REGISTERED → ADMITTED, or LOST) on the Growth dashboard or under Analytics → Enquiries. It also stores the first-touch UTM source/medium/campaign (when the landing URL carried them), a more precise channel (organic / paid / social / referral / direct) and a keyed one-way hash of the phone number and e-mail, used **only** to recognise repeat submissions. The hash cannot be reversed without the server key and is never displayed. If delivery fails, the record is removed.

## Autonomy and safety (Growth engine → Autonomy & limits, Super Admin only)

- **Mode 1 — Monitor & recommend.** No generation, no changes.
- **Mode 2 — Prepare automatically, humans approve** (default).
- **Mode 3 — Restricted execution.** Only explicitly ticked low-risk kinds run without a click (adding internal links whose anchor already exists; title/description experiments, never on the home page and at most one per page per 28 days), within a daily cap.
- **Always human-only, whatever the mode (hard-coded in `settings.ts › NEVER_AUTO`):** publishing, URL changes, redirects, canonical changes, noindex changes, rewriting a live article, cannibalisation fixes and technical fixes.
- Revisions (articles and title/description overrides), rollback and the audit log cover every change. AI usage is limited per run (`maxLlmPerRun`) and per month (AI control centre limits). When a limit is hit, generation stops but monitoring and analysis continue.

## Workers

All scheduling is server-side via `/api/cron/tick` (no browser timers). New workflows: `daily_monitor` (05:00 UTC), `measure_results` (06:00), `keyword_scoring` (weekly), `content_refresh_scan` (weekly), `competitor_scan` (weekly). They start disabled, like the existing gsc_sync, crawl and report workflows. Reliability:

- A due automation is claimed atomically and its job carries a unique `dedupeKey`, so concurrent ticks enqueue it once.
- At most one job per type runs at a time. This is enforced by a partial unique index in Postgres.
- Retries use exponential backoff. After the last attempt the job becomes DEAD and a notification is sent.
- Execution logs are kept per job.
- Concurrency, retries and timeouts can be capped with `SEO_MAX_CONCURRENT_JOBS`, `SEO_MAX_RETRIES` and `SEO_JOB_TIMEOUT_SECONDS` (see below).

## Server-side guardrails (environment variables)

Administrators choose schedules, the autonomy mode, weekly drafts and AI limits in the admin panel (stored in the database). Whoever runs the server can put hard limits on top of those with the `SEO_*` variables below. They can only make things **stricter**: a cap set here cannot be raised from the UI, and an empty variable leaves the admin setting in charge. They are read on every request or tick, so a restart is enough (no rebuild). The admin pages they affect show a *Server limits* note, and `/admin/settings/environment` validates them and lists any value that was ignored as invalid.

| Variable | Example | Effect |
|---|---|---|
| `SEO_AUTOMATION_ENABLED` | `true` | `false` is a kill switch: `/api/cron/tick` answers `{"paused":true}` and queues or runs nothing. *Run now* in the admin still works. Default `true`. |
| `SEO_AUTOMATION_INTERVAL_MINUTES` | `30` | Minimum minutes between ticks that do work, however often cron calls (claimed atomically in the `Setting` row `scheduler_tick`, so parallel callers cannot both pass). Other calls answer `{"skipped":true}`. Unset: every call does work. |
| `SEO_AUTOMATION_MODE` | `HYBRID` | Highest autonomy mode allowed: `MANUAL` = mode 1, `HYBRID` = mode 2, `AUTONOMOUS` = mode 3. A higher mode saved in the admin runs as this one. |
| `SEO_MAX_CONCURRENT_JOBS` | `2` | Jobs in `RUNNING` at once, across all workers and ticks (enforced in Postgres under an advisory lock). Still never two of the same type. Default 2. |
| `SEO_MAX_RETRIES` | `3` | Retries after a failed attempt, with backoff (attempts = retries + 1). Applies to newly queued jobs. *Run now* never retries. Default 2. |
| `SEO_JOB_TIMEOUT_SECONDS` | `900` | An attempt running longer is marked failed and retried. A job left `RUNNING` by a worker that died is re-queued after timeout + 5 minutes. Default 900. |
| `SEO_DAILY_TOKEN_LIMIT` | `100000` | AI tokens (input + output, all providers) per UTC day. Further AI calls are refused; monitoring continues. |
| `SEO_MONTHLY_BUDGET_USD` | `50` | AI spend per calendar month. The stricter of this and the AI Control Centre limit applies. **Only calls on models with a price entered in the AI Control Centre are counted.** Enter prices, or rely on the token limit as well. |
| `SEO_MAX_DRAFTS_PER_WEEK` | `3` | AI article drafts in any rolling 7 days, scheduled or started by hand. Also caps the *Drafts per week* setting. `0` = no AI drafts. |

**Timeout and hosting.** `/api/cron/tick` declares `maxDuration = 300`. On serverless hosts the request can be cut off after 5 minutes even though `SEO_JOB_TIMEOUT_SECONDS=900`. The job is then left `RUNNING` and re-queued by the stale-job recovery. On a long-running Node server (`next start`, Docker) the 900-second timeout applies as written. A timed-out handler cannot be interrupted mid-call. Its result is discarded and the attempt counts as failed.

**`DIRECT_URL`** (optional) is used only by the Prisma CLI (`prisma.config.ts`), for `npm run db:migrate`, when `DATABASE_URL` points at a connection pooler (PgBouncer, Supabase/Neon pooling). The running application always connects with `DATABASE_URL`.

## Search Console tools, Core Web Vitals, tracking and the integration audit

- **Sitemap submission needs the read/write Search Console scope** (`webmasters`). Connections made before this scope was added only have read access: click *Reconnect Google* once. The page shows which permission is granted and refuses to submit without it. A submission is reported as successful only when Google's record shows a submission time afterwards.
- **URL Inspection never requests indexing.** The API only reports what Google knows (verdict, coverage, canonicals, last crawl). Request indexing in Search Console itself.
- **Core Web Vitals:** *lab* = one simulated Lighthouse run; *field* = real Chrome users over 28 days, present only with enough traffic (URL-level, else whole-site, else none). They are never combined and nothing is estimated. `PAGESPEED_API_KEY` is optional but recommended.
- **Tracking:** with a GTM container, GA4 must be configured inside it: the site then loads only GTM and sends events to the `dataLayer` once. Without GTM, `NEXT_PUBLIC_GA4_ID` loads GA4 directly. The Meta Pixel is always loaded by the site; do not add a second Pixel tag in GTM. Tags load only after consent; `NEXT_PUBLIC_*` IDs are build-time.
- **Technical health** = share of crawled pages with no critical or high issue; no score exists for a crawl that reached no pages.
- **Schedules** can be *every N minutes* (15–1440) as well as daily/weekly/monthly. New-row defaults: integration health 30 min, Search Console and GA4 sync 6 h, crawl and keyword scoring daily. Existing rows keep their schedule until saved.
- **Integration audit:** *Run live checks* calls the database, Google, the website's own sitemap and robots.txt and each connected provider, then stores the result with its time. A variable being set never counts as verified.

## Admin routes, configuration and health

| Route | Purpose |
|---|---|
| `/admin` | Sign-in (first run: sends you to `/admin/setup`). Signed-in administrators go to the dashboard. `/admin/login` redirects here. |
| `/admin/dashboard` | Database health, integration status cards, headline figures, recent activity |
| `/admin/seo`, `/admin/analytics` | SEO Engine and Analytics |
| `/admin/settings` | Settings hub |
| `/admin/settings/integrations` | Database test, LLM providers and models, Google OAuth client + properties, keyword/research APIs, other services |
| `/admin/seo/search-console` | URL Inspection (read-only, with history) and sitemap list/submit/status, from Google's own records |
| `/admin/seo/performance` | Core Web Vitals via PageSpeed Insights: lab and field data shown separately |
| `/admin/seo/tracking` | GTM / GA4 / Meta Pixel configuration, double-count warnings, events GA4 actually received |
| `/admin/seo/integration-audit` | Live check of every integration with evidence, last success, last error and corrective action |
| `/admin/settings/environment` | Every environment variable the app reads: set/missing, valid/invalid, where, how to fix |

All admin pages and actions check the session server-side; visitors without one are redirected to `/admin`. The public site has only a small “Admin login” link in the footer.

**What can and cannot be changed from the UI.** API keys (OpenAI, Claude, Gemini, Groq, DataForSEO, Tavily) and the Google OAuth client ID/secret are saved encrypted in PostgreSQL (AES-256-GCM, last 4 characters shown, audit-logged, rate-limited tests, revocable). **Environment variables, including `DATABASE_URL`, cannot be changed from the UI**: they are read when the server starts, and the app would need the database to find the database. The Integrations page lets a Super Admin *test* a candidate URL from the server (never stored, logged or shown again), and the Environment page reports each variable. To switch databases set `DATABASE_URL` in your host and restart, then run `npm run db:migrate` (applies only new migrations; the app never runs migrations or resets data itself). There is no hosting-provider API integration.

Status cards are real checks: PostgreSQL (direct `pg` connection) and Prisma (a query) are probed on every load; provider cards show the stored result of the last real connection test, with its time, and **Re-test all connections** runs them again. Variable names such as `AUTH_SECRET`, `ADMIN_ACCESS_CODE_HASH`, `OPENAI_API_KEY` and `GA4_PROPERTY_ID` are *not used* by this application (see the Environment page for the equivalents).

## Analytics dashboard (`/admin/analytics`)

One page that answers: how many visit, from where, which pages, programmes and services perform, how organic SEO is growing, how many enquire, which channels produce enquiries, and how many become admissions. It reuses the existing integrations and tables (`Ga4Daily`, `Ga4Page`, `GscDaily`, `GscRow`, `Lead`, `AuditLog`, `Job`); the only additions are `Ga4Dim` / `GscDim` (aggregate breakdowns by channel, device, country, city, new/returning, campaign, event) and a few columns. There is no second tracking system, and **no personal data is ever sent to GA4**.

Tabs: Overview (11 KPI cards with previous-period comparison and trend) · Live · Traffic · Pages (+ per-page detail) · SEO · Enquiries & admissions · Courses · Sources & campaigns · Admin activity · Reports. Date filters: Today, Yesterday, Last 7/30/90 days, This month, Last month, custom range (UTC days, max ~16 months). The comparison period is the same length immediately before the range.

Permissions: `analytics.view` (Super Admin, SEO Manager, Content Manager) opens the dashboard; `analytics.manage` (Super Admin, SEO Manager) can sync, change an enquiry's status, see the admin-activity and reports tabs and export; the login history is Super Admin only. Credentials stay on the server; the browser only receives rendered figures and the Live panel's server-action responses.

How to read it honestly:

- **Live vs reports.** Only the Live tab reads GA4 Realtime (last 30 minutes; refreshes every 30 s while visible). Everything else is a *periodically synced report* and shows when it was last synced. If Realtime fails, the error is shown; visitors are never simulated. Realtime has no landing-page dimension, so “top active landing pages” are the pages currently being viewed.
- **Consent.** GA4 loads only after a visitor accepts analytics cookies, so visitor counts are **lower bounds**. Conversion rate = enquiries ÷ GA4 sessions therefore slightly overstates the true rate; the card says so.
- **Search Console is separate.** The SEO tab uses Search Console only; GSC clicks are never added to GA4 sessions. Search Console lags about three days, so Today/Yesterday show “no data”, not zero.
- **Unique visitors** are asked from GA4 for the whole range (daily users cannot be summed). If that request fails the card says unavailable.
- **Enquiry counting.** Every submission is one *submission*; *unique enquirers* merge submissions that share a phone/e-mail hash; submissions with neither count individually. Registrations and admissions come from the status staff set, grouped by *enquiry date*. WhatsApp clicks are button taps (GA4 event), not conversations.
- **Funnel.** Visitors → programme/service page visits → enquiries → counselling → registration → admission. Stage rates are shown only between stages staff record; the first stages come from consent-limited GA4 and are different units, so no rate is computed from them.
- **Programmes & services** are exactly the offerings in `src/lib/seo/catalogue.ts` (Academy programmes/workshops and Technologies capabilities, from the original content modules). An enquiry is attributed to one when its programme choice names it or it was sent from its page.
- Opportunity lists (rising/declining queries, high-impression/low-CTR) are simple rules with the rule printed beside them, not forecasts.

Data refresh: the daily `gsc_sync` / `ga4_sync` automations (and **Sync now**) also fill the breakdown tables. To back-fill history run **Sync now** with “Back-fill 16 months”, or queue `ga4_sync` / `gsc_sync` with payload `{"days": 480}`. Report exports (PDF and CSV) cover daily traffic, weekly website, monthly SEO, course performance, enquiries, admission conversion and marketing campaigns; every download is audit-logged. Queries are cached for a few minutes (`analytics` tag) and refreshed after each sync or status change.

To attribute campaigns, tag links with `utm_source`, `utm_medium`, `utm_campaign` (builder under Sources & campaigns). In GA4, mark `whatsapp_click`, `generate_lead` and `counselling_request` as key events.

## What was verified, and what was not

Verified locally (PostgreSQL 16, production build) against **local stand-ins for OpenAI, Tavily and Google** (client base URLs are overridable): setup/login/roles, encrypted storage, key tests, OAuth round trip with state check, Search Console and GA4 sync into the dashboard, keyword discovery and planning, AI draft → edit/revision → approve → publish → live page/blog/sitemap → unpublish, link approval, full-site crawl, optimizer approve → live `<title>`/description, scheduler tick, retries → dead job → notification, PDF/CSV reports and role restrictions.

Growth Engine: a second Playwright + SQL suite (89 checks, all passing) runs against the same stand-ins plus a stand-in competitor site. It covers:

- Opportunity detection from seeded Search Console data, the plan, idempotency, action fields and approve → execute → live title → rollback.
- Reject/postpone, experiments with control-based verdicts (a site-wide rise is *not* credited; a relative rise is) and measurement of due actions.
- Learning weights, article scan → revision → validation → diff → execute → live → rollback, and keyword-score provenance.
- Competitor crawl (robots.txt respected, metadata only), enquiry reference → organic lead → admission outcome, and Mode 1/2/3 behaviour including NEVER_AUTO and the daily cap.
- AI limit enforcement, the scheduler dedupe and per-type lock, retries → DEAD → notification, role gating, and refusal of private competitor hosts.

The original 51-check suite still passes.

**Not verified against the real services** (no credentials were available): Groq, OpenAI, Claude, Gemini, Google Search Console/GA4 (including the new per-page GA4 report), DataForSEO, Tavily. Measurement verdicts were tested on synthetic data only; with real traffic, expect many INCONCLUSIVE results on low-traffic pages, which is the intended honest outcome. The DNS check that refuses domains resolving to private addresses could not be exercised here (no external DNS); IP literals and localhost are refused by the format check. Request shapes follow each provider's public API, but run *Test connection* and one sync/draft after adding real keys, and expect to adjust model names or minor fields if a provider has changed.

## Autonomous engine: AI orchestration, quota and agents

**One entry point.** Every AI call goes through `src/lib/integrations/ai/orchestrator.ts` (`ai(task, prompt, …)`); the older `llm()` / `llmJson()` helpers map onto it, so all existing modules gained routing and quota control.

| Provider | Role | Used for |
|---|---|---|
| Groq | fast, high volume | keyword classification/intent/clustering/dedupe, metadata suggestions, outlines, issue classification, link anchors, bulk transforms |
| Gemini | reasoning, long-form | keyword strategy, content gaps, briefs, articles, improvements, competitor and quality analysis, final reports |
| Tavily | research | topic and question research, source discovery. Never a keyword-volume source |

Per call: cache → eligible providers (connected, not paused, within budget, a model present in the provider's **live** model list) → call with at most 3 tries and capped exponential backoff (`Retry-After` honoured; long waits mean "fall back") → validate (JSON parseable, optional validator; one repair try) → record usage → on failure use the next provider. When nothing can run **because of limits**, the job is *deferred* (stays queued with its attempts untouched, `runAt` = when capacity returns) rather than failed. The 15-minute `quota_housekeeping` job lifts expired pauses and releases deferred jobs early when capacity returns.

**Quota.** `AiUsage` records every attempt (status OK / ERROR / RATE_LIMITED / CACHED, tokens, latency, module, task, fallback). Budgets (Setting `ai_budgets`, editable on **AI usage**) are *internal* caps well below provider limits; priority reserves capacity (critical 100 %, high 90 %, normal 80 %, low 60 %). Remaining quota and reset times are shown only when the provider reported them (Groq response headers, Tavily `/usage`). Gemini exposes none. `SEO_DAILY_TOKEN_LIMIT` still applies across all providers.

**Keys.** `GROQ_API_KEY`, `GEMINI_API_KEY`, `TAVILY_API_KEY` may come from the environment (shown as "environment", never displayed). Models are chosen from the provider's own list; Pro-tier Gemini models are never auto-selected.

**Agents** (`/admin/seo/agents`) are named groups of workflows on the single scheduler/queue/quota manager, not separate schedulers. New workflows: `quota_housekeeping`, `keyword_maintenance`, `keyword_opportunities`, `content_gap_analysis`, `seo_maintenance`, `daily_report`, `weekly_report`, `executive_report`. All start disabled; enable them on the Automation page.

**Keyword lifecycle.** Duplicates (order/plural/Bangalore-vs-Bengaluru insensitive), off-topic terms and demand-less stale suggestions are *archived* (soft, reversible, history kept, never deleted). Intent is assigned by rules first and by Groq only for the rest. Cognicsa strategy seeds (18 business areas) are loaded on demand and are starting points, not search data.

**Safety.** Drafts stop at *In review*. The quality gate flags unverified claims (free internship, VTU approval/affiliation, guaranteed placement or certificates, hiring partners, certifications), templated phrasing, unsourced statistics and heading problems. Tavily results are stored as research evidence with their retrieval time.
