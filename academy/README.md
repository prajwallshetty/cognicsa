# Cognicsa Academy — cognicsa.com/academy

SEO-first website for **Cognicsa Academy** (Bengaluru-first, India-wide): AI, machine learning, generative AI, Python and software development training.
It lives in `academy/` as its own Next.js app, independent of the corporate site in the repo root, and shares its design tokens.

> **URL:** the Academy is served at **`https://cognicsa.com/academy`** (Next.js `basePath: "/academy"`, `NEXT_PUBLIC_BASE_PATH`). All canonicals, sitemap entries, structured data and the admin panel use that path. See *Hosting at cognicsa.com/academy* below.

## Run

```bash
cd academy
npm install
cp .env.example .env.local   # fill in what you have
npm run dev                   # http://localhost:3000/academy
npm run build && npm start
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

Log in at **`/academy/admin`** → *SEO Engine*. Everything below is real: figures come from your connected accounts, and anything not connected is labelled *unavailable* — nothing is estimated or demo data.

| Area | What it does | Needs |
|---|---|---|
| **Overview** | Clicks, impressions, CTR, position, organic sessions, key events, top queries/pages, declining pages, audit health, pending approvals, AI spend, integration status | Search Console / GA4 for traffic figures |
| **AI control centre** | OpenAI / Claude / Gemini keys (encrypted), default provider, model per task (research · writing · audit), max tokens, monthly spend/token limits, usage and cost, connection tests | A provider key. Cost is calculated only for models whose price you enter |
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
   cd academy
   export DATABASE_URL=postgresql://…  CREDENTIALS_ENCRYPTION_KEY=$(openssl rand -base64 32) ADMIN_SETUP_TOKEN=$(openssl rand -hex 16) CRON_SECRET=$(openssl rand -hex 16)
   npm run db:migrate
   ```
   Keep `CREDENTIALS_ENCRYPTION_KEY` safe and **never change it** once keys are saved.
2. **Create the Super Admin** — open `/academy/admin`; you are sent to `/admin/setup` (needs `ADMIN_SETUP_TOKEN`). Afterwards remove that variable.
3. **Connect an LLM** — *AI control centre* → paste a key → *Save & test*; choose models for research/writing/audit; set a monthly limit; enter model prices for cost tracking.
4. **Connect Google** — Google Cloud Console → create an OAuth client (*Web application*), enable *Search Console API*, *Google Analytics Data API*, *Google Analytics Admin API*; add redirect URI `https://cognicsa.com/academy/api/google/callback`; set `GOOGLE_CLIENT_ID/SECRET`. In *Integrations* click **Connect Google account** (use an account with access to the Search Console property and GA4 property), pick the properties, run the first syncs. Search Console data is filtered to `cognicsa.com/academy/` pages.
5. **Scheduler** — call the tick endpoint every 5–15 minutes (system cron, GitHub Actions, your host's cron):
   ```bash
   curl -fsS -H "Authorization: Bearer $CRON_SECRET" https://cognicsa.com/academy/api/cron/tick
   ```
   Then enable workflows under *Automation* (all start **off**; times are UTC).
6. **Daily use** — Keywords → *Discover* → *Plan topics*; Content → *Draft*; review/edit → *Approve & publish*; Site audit → *Run crawl*; Page optimizer → analyse, edit, approve; Overview → monitor.

## How changes reach the public site

Published articles, approved page titles/descriptions and approved internal links are stored in PostgreSQL and read by the public pages through tagged caches (`posts`, `seo-overrides`, `links`). Publishing/approving calls `updateTag`, so changes appear within a couple of seconds, with a short cache lifetime as a safety net. Without `DATABASE_URL` the public site serves only its built-in content and the build still succeeds.

## Security model

- Passwords: scrypt. Sessions: random 256-bit token in an httpOnly, SameSite=Lax cookie (path `/academy`), stored only as a SHA-256 hash. Login is rate-limited.
- API keys and the Google refresh token: AES-256-GCM at rest, decrypted server-side only, never sent to the browser (only the last 4 characters are shown).
- Every server action re-checks the signed-in user's role; pages redirect when the role lacks access. Admin responses are `noindex` and `no-store`; `/academy/admin` is disallowed in `robots.txt`.
- The optimizer only fetches pages of this site (no arbitrary URL fetching).
- The audit log records sign-ins, credential changes, publishing, approvals, user changes and downloads.

## Hosting at cognicsa.com/academy

The Academy is a separate Next.js app (`academy/`); the corporate site is in the repo root and also contains its own `/academy` pages. To serve this app at `cognicsa.com/academy`:

- **Same domain, two deployments (recommended):** deploy `academy/` anywhere (e.g. `https://academy-app.example.com`), then set `ACADEMY_ORIGIN=https://academy-app.example.com` on the **root** app. Its `next.config.ts` then proxies `/academy/*` to it (taking precedence over the root app's own `/academy` pages — remove those when you are ready), and the root `robots.txt` lists the Academy sitemap.
- **Or** put both behind one reverse proxy/CDN: `/academy/*` → Academy app, everything else → root app.

Set `NEXT_PUBLIC_SITE_URL=https://cognicsa.com` and `NEXT_PUBLIC_BASE_PATH=/academy` on the Academy app. The crawler can use `AUDIT_BASE_URL` if the server cannot reach its own public URL.

Known behaviour: the first request for a non-existent slug under a dynamic route can return HTTP 200 with the "Page not found" page (Next.js streaming) and `noindex`; later requests return 404.

## What was verified, and what was not

Verified locally (PostgreSQL 16, production build) against **local stand-ins for OpenAI, Tavily and Google** (client base URLs are overridable): setup/login/roles, encrypted storage, key tests, OAuth round trip with state check, Search Console and GA4 sync into the dashboard, keyword discovery and planning, AI draft → edit/revision → approve → publish → live page/blog/sitemap → unpublish, link approval, full-site crawl, optimizer approve → live `<title>`/description, scheduler tick, retries → dead job → notification, PDF/CSV reports and role restrictions.

**Not verified against the real services** (no credentials were available): OpenAI, Claude, Gemini, Google Search Console/GA4, DataForSEO, Tavily. Request shapes follow each provider's public API, but run *Test connection* and one sync/draft after adding real keys, and expect to adjust model names or minor fields if a provider has changed.
