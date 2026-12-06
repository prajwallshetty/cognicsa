# Implementation status

Last updated 2026-12-06. This file separates what was **verified by running it** from what is **not built**. "Verified" means exercised end to end against local stand-ins for Google, OpenAI/Groq and Tavily (base URLs are overridable). No live Google, LLM, DataForSEO or Tavily account has been tested.

## Phase 1 audit

| Module | Current status | Problem | Required fix |
|---|---|---|---|
| Admin Panel | Working: dashboard, SEO Engine (keywords, content, audit, optimizer, links, reports, AI centre, integrations, automation, activity), Growth Engine, Analytics, Users. Every route is gated server-side (`requirePage` / `guard`) | No pages for managing website content, courses, workshops, faculty, navigation, media, or enquiries as records. The brief's 17-item nav is not complete | CMS stage (below) |
| SEO Engine | Working end to end against stand-ins: keyword research, AI drafts with sources, review/approve/publish, crawler, optimizer, internal links, SEO Brain action queue, experiments, refresh, competitors, reports | Live providers untested. Keyword metrics only from Search Console (measured) or DataForSEO (third-party) and are omitted otherwise | Test with real keys; no code gap found |
| Database | PostgreSQL + Prisma, 7 migrations, `migrate diff` clean, FKs/uniques/indexes present | Content (courses, workshops, faculty, static pages, nav, settings) lives in TypeScript files, not the database. Model names differ from the brief (`User`, `Article`, `Keyword`, `Gsc*`, `Ga4*`, `Lead`…) | Content models in the CMS stage. Renaming working tables was **deliberately not done**: it adds risk and no behaviour |
| Authentication | Email + password (scrypt), hashed session tokens, 12 h cookie (HttpOnly, SameSite=Lax, Secure in prod), 4 roles, per-capability checks on every page/action/API route, audit log | Login throttling was an in-memory map: lost on restart, not shared across instances. No stored login history | **Fixed this stage**: `LoginAttempt` table, durable per-email (8/15 min) and per-IP (25/15 min) limits. The brief's "access code" login is not implemented: password login is equivalent and already hashed |
| CMS | Blog: draft → review → approve → publish → unpublish with revisions, live route, metadata, sitemap | Courses, workshops, faculty, FAQs, contact details, nav, footer and media are code, not CMS data | CMS stage |
| Analytics | `/admin/analytics`: 10 tabs from GA4, Search Console and enquiry records, exports, live panel | Charts are hand-written SVG (no chart library installed). GA4 consent undercounting is inherent | None needed for function |
| Integrations | Encrypted credentials (AES-256-GCM), Google OAuth with refresh, OpenAI/Groq/Claude/Gemini adapters with usage and spend limits, Tavily, DataForSEO | Live accounts untested. No sitemap submission or URL inspection API calls | Add if wanted |
| Automation | Server-side scheduler (`/api/cron/tick`), atomic claim, dedupe keys, per-type lock, retries with backoff, DEAD + notification, logs | Needs an external caller (cron) hitting the tick route | Documented in README |
| Tests | Were Playwright + SQL scripts outside the repo | Not in version control | **Fixed this stage**: scripts now in `tests/` |

## Admin routes and configuration (this stage)

- `/admin` (sign-in / redirect), `/admin/dashboard`, `/admin/seo`, `/admin/analytics`, `/admin/settings`, `/admin/settings/integrations`, `/admin/settings/environment` exist and are verified (62-check suite `tests/e2e/admin.js`).
- Bare `/admin` (no `/academy` prefix) now redirects to the mounted admin; `academy.cognicsa.com` added to the server-action allowed origins.
- Real health checks: PostgreSQL via `pg`, Prisma via a query, migration state from `_prisma_migrations`, last-successful-check timestamp.
- Google OAuth client ID/secret can be saved encrypted in the UI (environment variables still win).
- Environment page with required/optional, set/missing, validity, where configured and last validation; secrets never shown.
- Candidate `DATABASE_URL` test workflow (never stored). **Changing the live `DATABASE_URL` still requires the hosting environment**; no hosting-API integration exists.
- Old `/admin/seo/ai` and `/admin/seo/integrations` redirect to the new settings page.
- Not supported (labelled as such in the UI): image generation, error monitoring, WhatsApp API.

## Done and verified

- Everything in the Admin/SEO/Growth/Analytics list above (suites: 51 + 92 + 95 checks, all passing on the final build; 5 unit tests).
- **This stage:** durable login throttling and login history (`LoginAttempt`, migration `20261206090000_login_attempts`), unit tests (`npm test`), e2e suites committed (`npm run test:e2e`), this file.

## Not built (honest list)

These parts of the brief do not exist yet. Each is a separate, sizeable stage:

1. **Website CMS in the database** — models for pages/sections, courses, workshops, faculty, FAQs, navigation, site settings, media library, with admin CRUD, preview, revisions and cache revalidation, and the public site reading from them. Today these are code files, so editing them needs a deploy. Existing URLs and content would be seeded into the tables rather than replaced.
2. **Admissions & Enquiries management page** (list/filter enquiries; today status is edited from Analytics and the Growth page) and a `CourseRegistration` record.
3. **Sitemap submission and URL inspection** via the Search Console API.
4. Chart library (Recharts) — current SVG charts work and are interactive.
5. Renaming tables to the brief's names (not recommended).

## Known issues / caveats

- Unverified against live Google, OpenAI, Groq, Anthropic, Gemini, DataForSEO and Tavily.
- GA4 only records consenting visitors; visitor figures are lower bounds.
- `x-forwarded-for` is trusted for per-IP throttling: deploy behind a proxy that sets it.
- Login throttling can lock a legitimate user out for up to 15 minutes after 8 failures on their e-mail.

## Database changes this stage

`LoginAttempt(id, email, ip, success, createdAt)` with indexes on `(email, createdAt)` and `(ip, createdAt)`. Rows older than 30 days are pruned on successful sign-in. No existing data was touched.

## Credentials required

`DATABASE_URL`, `CREDENTIALS_ENCRYPTION_KEY` (also keys the repeat-enquiry hash), `ADMIN_SETUP_TOKEN` (first run), `CRON_SECRET`, `NEXT_PUBLIC_SITE_URL`. Provider keys (Groq/OpenAI/Claude/Gemini, Tavily, DataForSEO) and Google OAuth client ID/secret are entered in the admin panel or env. See `.env.example`, README and `LAUNCH-CHECKLIST.md`.

## Setup and tests

```bash
npm install && npm run db:migrate
npm test                      # unit tests (no database)
bash tests/e2e/run.sh e2e     # also: growth, analytics (needs Postgres :5433 with an empty academy_e2e DB, global Playwright)
```
