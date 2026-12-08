# COGNICSA — COMPLETE WEBSITE CMS IMPLEMENTATION REPORT

Date: 2026-12-08 · Branch `claude/zen-lovelace-bqkekl`

**How to read this report.** The CMS was built inside the existing Next.js 16 app, on the existing Prisma/Postgres database, with the existing admin authentication and roles. Everything below was tested locally against a disposable Postgres database and a production build (`next build` + `next start`), driven by Playwright and SQL assertions. This environment has no production host, no S3, no email provider and no real traffic, so anything that depends on those is labelled **CONFIGURATION REQUIRED** or **IMPLEMENTED — NOT YET VERIFIED**. Nothing in this report was marked verified without a test that ran.

Status labels: VERIFIED WORKING · IMPLEMENTED — NOT YET VERIFIED · PARTIALLY IMPLEMENTED · CONFIGURATION REQUIRED · FAILED · NOT IMPLEMENTED.

## Test summary (final runs, 2026-12-08)

| Suite | Result |
|---|---|
| Unit (`tests/unit`, includes 13 new CMS tests) | 37 / 37 |
| **CMS end-to-end** (`tests/e2e/cms.js`) | 125 / 125 (re-run after the final lint refactors: 125 / 125) |
| Existing e2e | 48 / 48 |
| Growth | 89 / 89 (after one test was updated, see "Changes to existing tests") |
| AI | 77 / 77 |
| Google | 59 / 59 |
| Analytics | 88 pass / 0 fail |
| Admin | 71 pass / 0 fail |
| `tsc --noEmit` | clean |
| ESLint on the CMS code | 0 errors (a few `<img>` warnings, intentional: media is served by our own route with `srcset`) |
| Production build | succeeds |

Bugs found *by these tests* and fixed during the work (so the numbers above are not first-run numbers):
1. **HTML sanitiser let `<script>` and `<style>` through** (cheerio types them as `script`/`style`, not `tag`). Found by a unit test; fixed; covered by a regression assertion.
2. Public pages returned **HTTP 500** for on-demand URLs because three site-layout client widgets read the URL outside a Suspense boundary. Fixed by wrapping them (header, analytics, WhatsApp button) in separate boundaries.
3. The new catch-all route made unknown URLs answer **200 (soft 404)**. Fixed with `src/proxy.ts`, which checks only paths outside the built-in sections and rewrites unknown ones to Next's real `/_not-found` (404).
4. A scheduled page would not appear on time because of caching. The published-page lookup now re-checks at least every 60 s while a page is scheduled.
5. Wrapping analytics in one shared Suspense delayed attribution capture by ~400 ms. Split into separate boundaries: now ~5 ms (growth suite caught it).

## A. Existing system audit and SEO protection map

- **One app, one database, one Prisma client** (`@/lib/prisma`, `db()`); the CMS uses it. No second schema, client or database. All CMS tables are *additive* (`prisma/migrations/20261211090000_cms`), prefixed `Cms…`.
- **Protected, not modified** (verified by `git diff 93e799c..HEAD` on `src/lib/seo`, `src/lib/services`, `src/lib/integrations`, `src/lib/blog`, `src/app/api/cron`, `src/app/api/google`, `sitemap.ts`, `robots.ts`, `src/lib/seo.ts`): SEO modules, SEO agents, job queue and schedules, Gemini/Groq/Tavily integrations, keyword/SEO tables, sitemap, robots, canonical and structured-data logic. The only SEO-area files that changed in that range are `seo/keywords/actions.ts` and `seo/keywords/page.tsx`, changed for the separate "CRUD speed" request, not for the CMS (see the performance report, section 11).
- No lines were removed from any existing Prisma model.
- Files outside the CMS that the CMS work did modify (all small and listed so they can be reviewed): `src/lib/auth/permissions.ts` (adds `cms.*` capabilities), admin `layout.tsx` (one nav item), site `layout.tsx` (header/announcement via CMS components, Suspense boundaries), `site-header.tsx`, `mobile-nav.tsx`, `site-footer.tsx` (optional props/slot; with no live CMS menu they render exactly as before), `tests/e2e/run.sh`/`env.sh` (CMS tables in the truncate list, media dir).

## B. SEO ↔ CMS integration layer — VERIFIED WORKING

- One-way outbox table `CmsEvent`: content type, content ID, public URL, status, timestamp, `consumedAt`. The CMS only appends rows (page publish/schedule/archive, structured-content publish). The e2e suite asserts events are written and that none is consumed by the CMS.
- The CMS does **not** call Gemini, Groq or Tavily, enqueues **no** jobs, triggers no crawl. The e2e suite snapshots `Job`, `Keyword`, `Article`, `PageOverride` and `SeoProposal` row counts before and after the entire CMS session: identical.
- CMS pages carry their own meta title, description and social image (the "approved SEO fields"); nothing else about SEO metadata is written.
- **The SEO engine does not yet read `CmsEvent`.** Wiring it to consume the outbox is deliberately left for explicit approval (the brief forbids changing SEO modules). — **NOT IMPLEMENTED (by design, awaiting approval).**
- **Sitemap:** CMS pages are **not** added to `sitemap.xml` (verified byte-identical before/after). Adding them touches sitemap logic and needs approval. Until then CMS pages are reachable and indexable by link, but not listed. Pages set to "Unlisted" are `noindex`.

## C. Modules

| # | Module | Status | Notes |
|---|---|---|---|
| 1 | Routes: `/admin/cms`, `pages`, `pages/new`, `blog`, `blog/new`, `media`, `navigation`, `menus`, `forms`, `submissions`, `testimonial`, `service`, `team`, `faq`, `footer`, `settings`, `activity` (+ `course`, `client`, `company`, `reusable`) | VERIFIED WORKING | every route resolves in the e2e suite; `menus` and `blog/new` redirect |
| 2 | Dashboard (real DB counts: published/draft/review/scheduled pages, articles, media + storage, new submissions, pending approvals, recent updates, publishing activity, health, quick actions) | VERIFIED WORKING | cached 60 s, invalidated on CMS changes |
| 3 | Page builder: create, edit, duplicate, preview, publish, unpublish, archive/restore, schedule, change slug, parent/hierarchy, visibility, 5 statuses, 20 section types, add/delete/duplicate/reorder (buttons and drag), desktop/mobile show/hide, media picker, draft save | VERIFIED WORKING | slug conflicts with existing routes refused; parent loops refused |
| 3a | Section types: hero, text, image, split, video, services grid, feature cards, stats, testimonials, team, logos, CTA, FAQ, pricing, contact, course listing, internship, restricted custom HTML, spacer/divider, reusable | VERIFIED WORKING (all 20 build and validate: unit test) · rendering e2e-verified for hero, text, image, contact+form, reusable, services, FAQ, courses | the other types render through the same renderer but were not each visually checked in a browser — **IMPLEMENTED — NOT YET VERIFIED** for stats, pricing, logos, team, testimonials, video, internship, split, features, spacer rendering |
| 3b | Rendering uses the site's own `PageHero`, `CtaBand`, `Faq`, `Button`, so CMS pages share the design language; no rebuild needed | VERIFIED WORKING | |
| 4 | Blog CMS | **PARTIALLY IMPLEMENTED** | The CMS Blog tab is a paginated, searchable index over the existing `Article` model, linking to the existing editor (draft/review/approve/publish, revisions, preview, categories) and its "new article" form. **Not built:** a new rich-text editor, tags, scheduling and duplicate for articles. Not duplicated on purpose: AI blog generation stays in the SEO engine. |
| 5 | Media library: upload (multiple), folders, search, alt text, caption, replace (same URL), delete with reference check, copy URL, picker, SVG sanitising, MIME-by-content validation, size limits, responsive WebP variants (480/960/1600) generated in the background, Range/ETag/immutable-ish caching, path-traversal protection | VERIFIED WORKING | files live on disk, never in Postgres (asserted) |
| 5a | Storage | **CONFIGURATION REQUIRED** | Local disk (`CMS_MEDIA_DIR`, default `./.cms-media`). In production this **must** be a persistent volume — on ephemeral hosting files are lost on redeploy. S3-compatible storage is not implemented. |
| 6 | Navigation: nested header/footer/mobile/secondary menus, indent/outdent/reorder, visibility, new-tab, activate/deactivate | VERIFIED WORKING | An inactive menu changes nothing; activating replaces header links without rebuild; deactivating restores the original header exactly (asserted). Footer menu adds a link row above the footer's bottom bar; the footer's existing columns are untouched. |
| 7 | Global settings: name, logo, favicon, default image, contact, WhatsApp, address, hours, social, footer text, copyright, announcement bar, header CTA | PARTIALLY IMPLEMENTED | Stored and editable; the **announcement bar** is wired to the public site and verified. Name/logo/favicon/contact/social/footer text/CTA are stored and validated, but the public header, footer, `site.ts` and structured data **still use their built-in values** (changing them would alter branding and structured-data logic, which the brief says not to do without approval). No environment-variable editing exists (asserted). |
| 8 | Services, team, testimonials, FAQs, clients, company content (generic structured-content engine) | VERIFIED WORKING | Testimonials, team and clients cannot be published without an explicit "approved / agreed to be listed" confirmation (tested). **No content was seeded** — no clients, testimonials, certifications or partnerships were invented. |
| 9 | Forms: field types (text, email, phone, textarea, select, checkbox, radio, consent), validation, consent text, statuses New/Contacted/In Progress/Converted/Closed/Spam, assignment, notes, filter/search, CSV export (formula-injection neutralised), honeypot, spam score, 24 h duplicate detection, per-IP rate limit, CSRF origin check, size limits | VERIFIED WORKING | |
| 9a | Email notification of submissions | CONFIGURATION REQUIRED | Uses the existing `deliverEnquiry` (Resend or webhook). Verified only against the local stand-in webhook; needs the production email/webhook settings. |
| 9b | File-upload fields in forms | NOT IMPLEMENTED | |
| 9c | PII | note | Submissions store personal data in Postgres, readable only by Content Manager and Super Admin; CSV export is capability-gated and audit-logged. This is a new data-handling decision: add it to the privacy policy and set a retention period. No retention/auto-delete job exists. |
| 10 | Courses CMS | VERIFIED WORKING | Category, duration, mode, curriculum, etc.; a fee must be explicitly approved to show; publishing is **blocked** when the text contains a placement/job guarantee or an unverified approval/recognition/certification claim (unit + e2e tested). The claim detector is a pattern list, not a guarantee: a human still reviews wording. |
| 11 | Reusable blocks with usage view | VERIFIED WORKING | The block's page lists where it is used. Editing a block changes every page that uses it; there is no per-page impact diff beyond that list. |
| 12 | Versioning and workflow: revision per save/transition, "what changed" and "compare to current", restore as a new draft version, review (submit / request changes / publish), publishing history in Activity | VERIFIED WORKING | Published content is a separate snapshot: draft edits never change the live page (tested); restoring or unpublishing keeps every version. Editors cannot publish; the "Request changes" note is shown to the author. Structured-content entries have versions but **no separate draft copy** — editing a published entry updates it live (shown in the editor). |
| 13 | Public integration | VERIFIED WORKING (new pages) · NOT IMPLEMENTED (migration of existing pages) | All existing routes return 200 and are not shadowed; unknown URLs still 404; the home page, header navigation, sitemap, robots and structured data are unchanged. The existing hard-coded pages (home, about, academy, technologies, innovations, contact, privacy, terms, blog) were **not** migrated into the CMS: doing that safely is a page-by-page project with approval and rollback, which was not started. |
| 14 | SEO boundary | VERIFIED WORKING | See section B. |
| 15 | Security | VERIFIED WORKING | See section D. |
| 16 | Performance | VERIFIED WORKING (within local limits) | Server-side pagination and search everywhere (pages, media API, submissions, entries, activity, blog); selects limited to needed columns; indexes on the new tables; the media picker loads 24 per page with debounced search; heavy editors are client components loaded only on their routes; dashboard summary cached; image variants generated in the background (`after`). No virtualised table was needed because no table loads more than one page. Not load-tested. |

## D. Security — VERIFIED WORKING (tested)

- Auth: existing passkey sessions; anonymous access to `/admin/cms`, upload and CSV export refused.
- Roles map to the **existing four roles** (no new roles were invented): `cms.view` all four; `cms.edit` and `cms.media` Super Admin, Content Manager, Editor; `cms.publish`, `cms.forms`, `cms.submissions` Super Admin and Content Manager; `cms.settings` Super Admin only. The brief's "Administrator" and "Viewer" have no separate role in this project: SEO Manager acts as the view-only role in the CMS. Tested: Editor can edit but sees no Publish and cannot open submissions, change settings or export; SEO Manager cannot upload and sees no "New page".
- Server-side validation of every field; rich text and custom HTML pass an allow-list sanitiser on save (scripts, styles, iframes, forms, event handlers, `javascript:` URLs removed); SVG sanitised and served with a sandbox CSP; uploads checked by content, not just extension; size limits (image 10 MB, video 100 MB, document 15 MB); cross-origin uploads and form posts refused; per-IP rate limiting on public forms (per instance); path traversal in `/media` refused; draft preview requires sign-in; every CMS write is in the audit log (Activity page).
- No CSRF token library was added; protection is the same-origin check on the two JSON/multipart endpoints and Next's built-in Server Action origin check.

## E. Public site integrity — VERIFIED WORKING

11 existing public routes + robots + sitemap return 200; sitemap byte-identical with CMS pages present; a CMS page has no horizontal overflow at 375 px; section headings are visible on mobile; the original header and footer are intact when no menu is live.

## F. Changes to existing tests

- `tests/e2e/growth.js`: the keyword-score assertions now wait for the background job and reload the page, because "Score opportunities" now runs in the background (the earlier AI-blocking fix), not inline.
- `tests/e2e/run.sh` / `env.sh`: CMS tables added to the truncate list; media directory set; `cms` suite added.

## G. Known limitations and required decisions

1. **Media storage is local disk.** Production needs a persistent volume or S3 (CONFIGURATION REQUIRED).
2. **Rate limiter and caches are per instance.** With several instances limits are per instance and cache refresh can lag up to the cache window (≤ 1 min).
3. **CMS pages are not in the sitemap** and the SEO engine does not yet consume `CmsEvent` (needs your approval).
4. **Existing pages are not migrated** and site-wide settings (logo, contact, social, footer text, CTA) are stored but not applied to the built-in header/footer/structured data (needs your approval).
5. **Blog:** index only; no new editor, tags or scheduling (PARTIALLY IMPLEMENTED).
6. **Changing a published page's URL** does not create a redirect; the editor warns about it.
7. **No retention policy** for form submissions.
8. Several section types are implemented and validated but not each browser-verified (see 3a).
9. No accessibility audit beyond labels/roles/focus basics was run; no cross-browser testing (Chromium only).

## H. How to run the tests

```bash
node --test --experimental-strip-types tests/unit/*.test.ts
tests/e2e/run.sh cms        # needs Postgres on :5433 with an empty cognicsa_e2e database
```
