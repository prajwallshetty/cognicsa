# Cognicsa Academy website, Admin, SEO Engine & Analytics

One Next.js application (the repository root) serves everything: the public **Cognicsa Academy** website, the corporate **Cognicsa** pages, the **Admin Panel**, the **SEO Engine** and **Analytics**. There is one `package.json`, one Prisma schema/client/migration history, one PostgreSQL database (`DATABASE_URL`), one `.env`, and one deployment.

| Area | URL | Code |
|---|---|---|
| Academy website | `/`, `/courses`, `/workshops`, `/blog`, `/admissions`, `/faculty`, `/projects`, `/about`, `/contact`, `/privacy`, `/terms` | `src/app/(website)`, `src/components/website`, `src/lib/academy` |
| Corporate site | `/company` (+ `/company/about|contact|privacy|terms`), `/technologies/*`, `/innovations`, `/academy/*` | `src/app/(company)` |
| Admin login / dashboard | `/admin`, `/admin/dashboard` | `src/app/admin`, `src/components/admin` |
| SEO Engine | `/admin/seo/*` | `src/app/admin/(panel)/seo`, `src/lib/seo`, `src/lib/services/growth` |
| Analytics | `/admin/analytics` | `src/app/admin/(panel)/analytics`, `src/lib/analytics`, `src/components/analytics` |
| Settings / integrations / environment | `/admin/settings`, `/admin/settings/integrations`, `/admin/settings/environment` | `src/app/admin/(panel)/settings` |
| API | `/api/admin/*`, `/api/cron/tick`, `/api/google/{connect,callback}` | `src/app/api` |

Shared code: `src/lib/prisma.ts` (the only Prisma client), `src/lib/auth`, `src/lib/credentials.ts`, `src/lib/crypto.ts`, `src/lib/integrations/{google,ai}`, `src/lib/services/{jobs,growth,system}`.

**Legacy URLs.** Earlier builds served the Academy under `/academy` with its blog at `/learn`. `next.config.ts` permanently redirects `/learn/*`, `/academy/learn/*`, `/academy/courses*`, `/academy/admissions|faculty|projects`, `/academy/admin*` and `/academy/api/*` to the new paths. `/academy/programmes` and `/academy/workshops` are corporate-site pages and are not redirected. Migration `20261206120000_unify_site_paths` rewrites stored `/learn/…` page paths (overrides, proposals, actions, experiments, link suggestions, keyword targets, lead pages) to `/blog/…`; historical Search Console / GA4 rows are left untouched and normalised when read.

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

Next.js 16 (App Router, Cache Components) · React 19 · TypeScript · Tailwind v4 · Radix/shadcn-pattern primitives · Framer Motion · Lucide · Zod.

## Structure

```
src/lib/site.ts            ← ALL contact details, WhatsApp, GBP, social. Unverified values are null and hidden.
src/lib/content/courses.ts ← 6 programmes: syllabus, weekly outcomes, projects, assessment, FAQs, fees, batches
src/lib/content/workshops.ts, people.ts (faculty / student projects / testimonials — empty until verified)
src/lib/content/posts-*.ts ← 12 articles; blog.ts, blog-types.ts (categories, authors)
src/lib/enquiry/           ← schemas (shared client/server), server action, delivery
src/lib/analytics.ts       ← consent-gated event tracking
src/app/                   ← routes, sitemap.ts, robots.ts, opengraph-image.tsx
```

Routes: `/`, `/courses`, `/courses/{ai-machine-learning,ai-finishing-school,four-week-ai-training,generative-ai,python-programming,software-development}`, `/workshops`, `/workshops/{two-day-ai-workshop,college-ai-workshops}`, `/projects`, `/faculty`, `/learn` (+ `/learn/{slug}`, `/learn/category/{slug}`, `/learn/author/{slug}`), `/about`, `/admissions`, `/contact`, `/privacy`, `/terms`.

## Content rules (nothing invented)

- **Unverified = hidden.** Phone, address, hours, Google Business Profile, map, social links, WhatsApp number, fees and batch dates are `null`/empty until supplied. Structured data includes an address/phone only when set.
- **Faculty, student projects, testimonials** are empty lists. Pages show honest empty states; `/faculty` is `noindex` and left out of the sitemap until profiles exist.
- **Fees and batches** show “shared during counselling” until `fees` / `batches` are filled in a course. When batches exist, `CourseInstance` structured data is emitted automatically.
- **Curricula are drafts** written for Academy review. Durations for the four programmes the brief did not specify (AI & ML 8w, Generative AI 8w, Python 6w, Software Dev 16w) are proposals to confirm.
- **Articles** are original, attributed to the editorial team, and carry `reviewedBy: null`. Have a subject expert review each one, then set `reviewedBy` (it renders on the page) and `updated`.
- **Imagery** is code-drawn (hero scene, per-category article art). No stock photos and no invented people. Replace with real classroom, faculty and student photographs (with consent) and add descriptive `alt` text.

## SEO implementation

Metadata API on every page (unique title ≤ 65 chars and description, canonical, Open Graph, Twitter), `sitemap.xml` (indexable pages only), `robots.txt` (allows only the canonical host; non-canonical/preview hosts are `Disallow: /`), breadcrumb navigation + `BreadcrumbList`, `EducationalOrganization` + `WebSite` sitewide, `Course` on each programme and workshop, `Article` on posts, `FAQPage` where FAQs appear, `ItemList` on the catalogue, `ContactPage`. All pages are statically prerendered.

## Admissions, WhatsApp and tracking

- **Forms**: admissions (name, phone, email, college, qualification, graduation year, course, batch, consent), quick counselling call-back, workshop enquiry. Zod validation on client and server, honeypot, minimum-fill-time and rate-limit spam protection, accessible errors.
- **Delivery needs configuration**: set `RESEND_API_KEY` + `ENQUIRY_TO_EMAIL`, **or** `ENQUIRY_WEBHOOK_URL` (CRM, Google Sheets via Apps Script, Zapier/Make/n8n). With neither, the form says submissions are not connected and gives the email address; it never fakes a success.
- **WhatsApp**: set `NEXT_PUBLIC_WHATSAPP_NUMBER` (digits, international format). Floating button and per-course prefilled messages (`waMessage` in `courses.ts`) use it. Without a number the floating button points to the counselling form instead.
- **Tracking events** (pushed only after consent): `whatsapp_click`, `generate_lead` (admissions), `counselling_request`, `workshop_enquiry`, each with a `source`.

## Analytics

`NEXT_PUBLIC_GTM_ID` (preferred; configure GA4 and Meta inside GTM) or `NEXT_PUBLIC_GA4_ID`, optional `NEXT_PUBLIC_META_PIXEL_ID`. Nothing loads until the visitor accepts the consent banner; the banner only appears when an ID is configured. Search Console: DNS verification (preferred) or `NEXT_PUBLIC_GSC_VERIFICATION`. No IDs are invented.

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
| **Page optimizer** | Paste an Academy URL → live on-page analysis + AI proposal; edit, then approve to apply the new title/description to the live page. Revert any time | LLM key |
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

The weekly `content_refresh_scan` inspects published articles for: age, broken external references, broken internal links, thin/short sections, weak headings, missing examples, missing course links, course facts that disagree with `courses.ts`, and real search queries the article does not answer. *Generate revision* asks the LLM to **preserve** existing content. The revision is validated (word/paragraph retention plus quality checks) and enters the approval queue with a line diff. Approving and executing changes to a live article need the `content.publish` permission. Built-in articles are copied into the CMS on first change, and before/after revisions are stored. Rollback creates a new revision.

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

## Admin routes, configuration and health

| Route | Purpose |
|---|---|
| `/admin` | Sign-in (first run: sends you to `/admin/setup`). Signed-in administrators go to the dashboard. `/admin/login` redirects here. |
| `/admin/dashboard` | Database health, integration status cards, headline figures, recent activity |
| `/admin/seo`, `/admin/analytics` | SEO Engine and Analytics |
| `/admin/settings` | Settings hub |
| `/admin/settings/integrations` | Database test, LLM providers and models, Google OAuth client + properties, keyword/research APIs, other services |
| `/admin/settings/environment` | Every environment variable the app reads: set/missing, valid/invalid, where, how to fix |

All admin pages and actions check the session server-side; visitors without one are redirected to `/admin`. The public site has only a small “Admin login” link in the footer.

**What can and cannot be changed from the UI.** API keys (OpenAI, Claude, Gemini, Groq, DataForSEO, Tavily) and the Google OAuth client ID/secret are saved encrypted in PostgreSQL (AES-256-GCM, last 4 characters shown, audit-logged, rate-limited tests, revocable). **Environment variables, including `DATABASE_URL`, cannot be changed from the UI**: they are read when the server starts, and the app would need the database to find the database. The Integrations page lets a Super Admin *test* a candidate URL from the server (never stored, logged or shown again), and the Environment page reports each variable. To switch databases set `DATABASE_URL` in your host and restart, then run `npm run db:migrate` (applies only new migrations; the app never runs migrations or resets data itself). There is no hosting-provider API integration.

Status cards are real checks: PostgreSQL (direct `pg` connection) and Prisma (a query) are probed on every load; provider cards show the stored result of the last real connection test, with its time, and **Re-test all connections** runs them again. Variable names such as `AUTH_SECRET`, `ADMIN_ACCESS_CODE_HASH`, `OPENAI_API_KEY`, `GA4_PROPERTY_ID` and `DIRECT_URL` are *not used* by this application (see the Environment page for the equivalents).

## Analytics dashboard (`/admin/analytics`)

One page that answers: how many visit, from where, which pages and courses perform, how organic SEO is growing, how many enquire, which channels produce enquiries, and how many become admissions. It reuses the existing integrations and tables (`Ga4Daily`, `Ga4Page`, `GscDaily`, `GscRow`, `Lead`, `AuditLog`, `Job`); the only additions are `Ga4Dim` / `GscDim` (aggregate breakdowns by channel, device, country, city, new/returning, campaign, event) and a few columns. There is no second tracking system, and **no personal data is ever sent to GA4**.

Tabs: Overview (11 KPI cards with previous-period comparison and trend) · Live · Traffic · Pages (+ per-page detail) · SEO · Enquiries & admissions · Courses · Sources & campaigns · Admin activity · Reports. Date filters: Today, Yesterday, Last 7/30/90 days, This month, Last month, custom range (UTC days, max ~16 months). The comparison period is the same length immediately before the range.

Permissions: `analytics.view` (Super Admin, SEO Manager, Content Manager) opens the dashboard; `analytics.manage` (Super Admin, SEO Manager) can sync, change an enquiry's status, see the admin-activity and reports tabs and export; the login history is Super Admin only. Credentials stay on the server; the browser only receives rendered figures and the Live panel's server-action responses.

How to read it honestly:

- **Live vs reports.** Only the Live tab reads GA4 Realtime (last 30 minutes; refreshes every 30 s while visible). Everything else is a *periodically synced report* and shows when it was last synced. If Realtime fails, the error is shown; visitors are never simulated. Realtime has no landing-page dimension, so “top active landing pages” are the pages currently being viewed.
- **Consent.** GA4 loads only after a visitor accepts analytics cookies, so visitor counts are **lower bounds**. Conversion rate = enquiries ÷ GA4 sessions therefore slightly overstates the true rate; the card says so.
- **Search Console is separate.** The SEO tab uses Search Console only; GSC clicks are never added to GA4 sessions. Search Console lags about three days, so Today/Yesterday show “no data”, not zero.
- **Unique visitors** are asked from GA4 for the whole range (daily users cannot be summed). If that request fails the card says unavailable.
- **Enquiry counting.** Every submission is one *submission*; *unique enquirers* merge submissions that share a phone/e-mail hash; submissions with neither count individually. Registrations and admissions come from the status staff set, grouped by *enquiry date*. WhatsApp clicks are button taps (GA4 event), not conversations.
- **Funnel.** Visitors → course page visits → enquiries → counselling → registration → admission. Stage rates are shown only between stages staff record; the first stages come from consent-limited GA4 and are different units, so no rate is computed from them.
- **Courses** are exactly the courses and workshops in the CMS (`courses.ts`, `workshops.ts`). “Courses created” is *not tracked* because courses live in code.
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
