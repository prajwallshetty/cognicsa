# Website recovery report

Date: 2026-12-06 · Branch: `claude/zen-lovelace-bqkekl`

## Summary

The original Cognicsa website is back as the public site, unchanged. The Academy website that had replaced it is
removed. The admin panel, SEO Engine and Analytics remain, behind a login at `/admin`, and now manage the original site.

No database was reset. No table or migration was deleted, and no uncommitted work was lost.

## 1. Original working commit

**`ba75c162cf2233d9ed203dce09ce8826d7a7e5b8`**: "Fix admin entry routes; add dashboard, settings, environment and health checks"

This is the last commit in which the repository root served the original website:
- Home, Technologies (5 capability pages), Academy (programmes and workshops), Innovations, About, Contact, Privacy and Terms.
- Its own header, footer, intro screen and WhatsApp button.

The Academy site and admin then lived in a separate nested project, `academy/`.

I compared it against `fd6b47d`, the website before any Academy work. Every public page is the same; only `robots.ts` differs, where `ba75c16` disallows the admin path. So `ba75c16` is a faithful copy of the original website.

Before changing anything, I saved the pre-recovery state on the branch `backup/pre-recovery-9b4fdf9` and pushed it to origin. I ran no `git reset --hard` and no `git clean`.

## 2. Problematic commit

**`78d7f08c408140bbd4928e13820cc1612f491325`**: "Merge Academy site, admin, SEO Engine and analytics into the root Next.js app (WIP checkpoint)"

This commit did the following:
- Put a new Academy website at `/`, with `/courses`, `/workshops`, `/blog`, `/admissions`, `/faculty`, `/projects`, `/about` and `/contact`.
- Moved the original home, About, Contact, Privacy and Terms to `/company/*`.
- Added the Academy site's own header and footer.

Three follow-up commits continued that layout: `9661efc`, `2975c8f` and `9b4fdf9` (which removed the nested `academy/` project).

## 3. Files recovered and files retained

### Recovered from `ba75c16`

**Pages:**
- All website pages are back at their original URLs under `src/app/(site)/`.
- `(site)` is a route group, so it does not appear in URLs.
- `layout.tsx`, `template.tsx`, `loading.tsx`, `not-found.tsx` and `globals.css` are byte-identical to `ba75c16`.
- `src/app/sitemap.ts` is restored. It also lists published blog articles, but adds none while there are none.
- The icons and Open Graph image are at the app root, with their original URLs.

**Components, content and assets:**
- Unchanged from `ba75c16`: `src/components/**`, `src/lib/content/**`, `src/lib/site.ts`, `src/lib/routes.ts`, `src/lib/seo.tsx`, `src/lib/enquiry/{schemas,deliver}.ts` and `public/**`.

**The 20 page files have two edits each, both invisible:**
- `export const metadata` became `const metadata`.
- Each file now exports `generateMetadata = withSeoOverrides(metadata)`.
- With no approved override, the generated metadata is byte-for-byte the original.

### Removed: the Academy replacement

- `src/app/(website)`, `src/app/(company)`, `src/components/website` and `src/lib/academy`.
- The 12 static Academy articles.

All of it remains in git history: `9b4fdf9` and the backup branch.

### Retained: admin, SEO Engine and Analytics

**Areas:**
- `src/app/admin/**`, `src/app/api/**` and `src/components/{admin,analytics}`.
- `src/lib/{auth,credentials,crypto,prisma,admin-action}.ts`, `src/lib/integrations/**`, `src/lib/services/**`, `src/lib/seo/**` and `src/lib/analytics/**`.
- `prisma/**` and `tests/**`.

**Changes to the retained code:**
- The admin has its own root layout, `src/app/admin/layout.tsx`. It never renders the website's header, footer or analytics.
- `src/app/global-not-found.tsx` renders the website's own 404 page for unknown URLs.

### New: integration with the original website

| File | Purpose |
|---|---|
| `src/lib/seo/catalogue.ts` | The site's offerings, read from the original content modules: Academy programmes and workshops, and Technologies capabilities |
| `src/lib/seo/inventory.ts` | Finds every page from `routes.ts` and published articles, and reads each page's live title, description and text |
| `src/lib/seo/page-metadata.ts` | `withSeoOverrides`: applies approved titles and descriptions |
| `src/lib/seo/paths.ts` | Path normalisation |
| `src/lib/blog/*` | Database-backed articles, approved links and overrides; reads never throw |
| `src/components/blog/rich-text.tsx` | Renders article bodies |
| `src/app/(site)/blog/page.tsx` | Article index at `/blog`. Uses the website's own `PageHero` and `CtaBand`. `noindex` while empty |
| `src/app/(site)/blog/[slug]/page.tsx` | Article pages, with `BlogPosting` and `FAQPage` structured data |
| `src/lib/enquiry/actions.ts` | The original form, unchanged for visitors. It also records an anonymous lead for analytics (no name, e-mail or phone), but only when a database is configured |
| `src/lib/attribution.ts` | Also records the visitor's referring host (or "direct") in the existing hidden attribution fields, so leads get a channel |

## 4. Database changes

**None in this recovery.** There is one Prisma schema (`prisma/schema.prisma`), one client (`src/lib/prisma.ts`) and one `DATABASE_URL`. No new database or Prisma project was created.

All 7 existing migrations are kept and none were edited:
- `init`
- `growth_engine`
- `job_dedupe`
- `job_type_lock`
- `analytics`
- `login_attempts`
- `unify_site_paths`

No table was dropped and no data was deleted. `npm run db:migrate` (`prisma migrate deploy`) only applies pending migrations.

Rows that earlier builds stored against Academy-replacement URLs are kept untouched. They no longer match a page, so they have no effect. Examples are overrides or keyword targets on `/courses/...`.

## 5. Crash cause and fixes applied

**Cause.** During `next build`, public pages are prerendered. In the merged build they read the database (articles, page overrides) without error handling. So:
- An unmigrated database failed with Prisma `P2021` ("table does not exist").
- An unreachable database failed with "Can't reach database server".

Either way, the whole production build failed. `/admin` likewise threw when it queried a database that was not migrated.

**Fixes:**
- Every public database read is cached and tagged, and wrapped in `try/catch`. On failure it logs one line and returns "nothing": `src/lib/blog/posts.ts` and `src/lib/blog/live.ts`. The website then renders exactly as the original, without articles or overrides.
- The Postgres connection has a 5 s connect timeout (`src/lib/prisma.ts`), so an unreachable host cannot stall a build or request.
- `databaseStatus()` tells `/admin` and `/admin/setup` whether the database is missing, unreachable or not migrated. Each case shows instructions instead of crashing (`DbNotReady`, `DbMissing`).
- **An earlier render problem from the same stage:** URL hooks in the root layout suspended prerendering and dropped the header and footer from the server HTML. This is avoided by giving the website and the admin separate root layouts. The website layout is the original file, unmodified.

**Verified.** `next build` exits 0 in four cases:
- no `DATABASE_URL`
- an empty, unmigrated database
- an unreachable host (`localhost:5999`)
- a migrated database

In the failure cases the log shows one-line messages such as `[blog] could not read published articles: The table public.Article does not exist`.

## 6. Admin routes

All are protected server-side: an unauthenticated request redirects to the sign-in page at `/admin`. All are `noindex` and `no-store`, and `robots.txt` disallows them. The public website has no links to them.

| Route | What it is |
|---|---|
| `/admin` | Sign-in, or first-run setup on a fresh database |
| `/admin/dashboard` | Overview |
| `/admin/seo` | SEO Engine overview |
| `/admin/seo/keywords` | Keyword research |
| `/admin/seo/content` | Blog article pipeline |
| `/admin/seo/audit` | Site crawl |
| `/admin/seo/automations` | Scheduled workflows. `/admin/seo/automation` redirects here |
| `/admin/seo/{links,optimizer,reports,growth,ai,integrations,activity}` | Further SEO Engine pages |
| `/admin/analytics` | Analytics dashboard |
| `/admin/settings` | Settings |
| `/admin/settings/integrations` | Integrations |
| `/admin/settings/environment` | Environment |
| `/admin/users`, `/admin/setup` | Users and first-run setup |

`/academy/admin*` and `/academy/api/*`, from the nested-project era, redirect with 308 to `/admin*` and `/api/*`. The website's own `/academy` pages are untouched.

## 7. SEO features integrated with the original website

- **Pages.** The engine discovers pages automatically from `src/lib/routes.ts`, the same list the sitemap uses, plus published articles. Titles, descriptions and text come from the live pages, cached for hours. New routes added to `routes.ts` appear in the sitemap and the engine.
- **Metadata.**
  - Audit fixes, the page optimizer, CTR fixes and title experiments change only the `<title>`, meta description and their OG/Twitter copies.
  - They take effect only after admin approval, through `PageOverride`.
  - Every change can be reverted.
- **Sitemap and robots.**
  - The sitemap is the original list, plus `/blog` and articles once published.
  - `robots.txt` disallows `/admin` and `/api`.
  - The audit checks for a missing sitemap, broken pages, noindex pages listed in the sitemap, and robots rules that block public sections.
- **Internal linking.** Suggestions point articles to the relevant programme, workshop or service page and to same-topic articles. They are applied only after approval, and only inside articles; the coded pages are never rewritten.
- **Blog.**
  - Articles are drafted (by hand or with AI), reviewed, approved and published in `/admin/seo/content`.
  - They appear at `/blog/{slug}` in the site's own design.
  - Unpublishing removes them immediately.
  - The blog is not added to the navigation.
- **Keywords and content planning.** These map to the site's real pages and offerings. The AI prompts describe Cognicsa as the company (Technologies, Academy, Innovations).
- **Analytics.** Programme and service performance uses the original offering pages. Enquiries are attributed by the programme chosen on the original form, or by the page the form was sent from.

## 8. Build and test results

Every check below was run on this branch.

**Static checks and unit tests:**

| Check | Result |
|---|---|
| `npx tsc --noEmit` | Pass, no errors |
| `npm run lint` | Pass: 0 errors, 3 warnings (unused variables) |
| `npm test` (unit) | 5 of 5 pass |

**Production builds:**

| Build | Result |
|---|---|
| No database | Pass. All 20 original pages prerendered static |
| Unmigrated database | Pass |
| Unreachable database | Pass |
| Migrated database (e2e runs) | Pass |

**Comparison with `ba75c16`.** Both builds were served side by side and 23 URLs compared:
- Status codes match on all 23 URLs.
- Visible text is identical on all 20 pages and the sitemap.
- Markup differs only in generated React IDs and server-action hashes.
- `robots.txt` differs on purpose: it disallows `/admin`, not `/academy/admin`.
- `/does-not-exist` returns 404 on both. The 404 page now renders its content directly instead of streaming it.

**Screenshots.** Full-page Playwright screenshots were compared pixel by pixel at 1440×900 and 390×844:
- Pages: home, About, AI capability, AI Finishing School, Contact and the 404 page.
- Result: 12 of 12 identical.

**End-to-end suites** (`npm run test:e2e`). These use Postgres, Playwright and local stand-ins for Google and the AI providers:

| Suite | Result |
|---|---|
| e2e | 51/51 pass |
| growth | 93/93 pass |
| analytics | 95/95 pass |
| admin | 71/71 pass |

The suites were rewritten to use the original site's URLs. They cover:
- admin setup and login, roles, and route protection
- the publish/unpublish lifecycle of an article on the public `/blog`
- an approved title appearing on an original page, and rollback
- the crawl, links, keywords, reports and automations
- an enquiry from the original contact form becoming an anonymous lead
- redirects, and the public site having no admin links

**Test-harness fixes made along the way:**
- `run.sh` never stopped the previous mock server: the kill pattern did not match the absolute path it is started with. So stale mocks could serve every run. Fixed.
- `growth.js` called a script that existed only in a temporary folder. That script is now `tests/e2e/restart-noflag.sh`.

## 9. Remaining issues

- **Live services untested.** No live Google, Groq/OpenAI, Tavily or DataForSEO account was tested; all were exercised against local stand-ins.
- **No production deploy or real database.** No deployment or production database was available. Run `npm run db:migrate` against production before deploying.
- **Stale rows from the Academy-replacement stage.** Rows created then (articles, overrides, keyword targets on `/courses/...`, `/workshops/...`) were kept and are now inactive. Review them in the admin and archive what is not needed.
- **Blog link.** The website does not link to `/blog`; add a link wherever you want articles to be found.
- **Page inventory needs to reach the site.** It reads live pages from `AUDIT_BASE_URL` (default `NEXT_PUBLIC_SITE_URL`). Set `AUDIT_BASE_URL` to an internal address if the server cannot reach its public URL.
- **404 rendering.** The 404 page uses `experimental.globalNotFound`. It looks identical, but its content is rendered directly rather than streamed.
- **Original placeholders.** Content placeholders from the original site still need confirming (README, "Content that needs confirming before launch").
