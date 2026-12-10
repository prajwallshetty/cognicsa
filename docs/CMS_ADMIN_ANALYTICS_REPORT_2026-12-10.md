# COGNICSA — CMS REPAIR, ADMIN UX & ANALYTICS INTEGRATION REPORT

Date: 2026-12-10 · Branch: `claude/zen-lovelace-bqkekl` · Scope: the existing Cognicsa application (one CMS, one database, one Prisma client).

Status words used throughout:
- **VERIFIED WORKING**: exercised end to end in a production build, in a real browser, and observed to work.
- **IMPLEMENTED — NOT VERIFIED**: code exists and compiles but was not exercised in this pass.
- **PARTIALLY IMPLEMENTED**: some of what was asked exists.
- **CONFIGURATION REQUIRED**: works only once someone sets a value or a service.
- **FAILED**: tried and does not work.
- **NOT IMPLEMENTED**: not built.

All browser tests ran against a local production build (`next build` + `next start`) with a throwaway local PostgreSQL. Nothing was written to production. Production was only read, with a read-only SQL session that took counts and no rows.

---

## 1. Summary

| Area | Status |
|---|---|
| Root cause of "CMS shows nothing" found | VERIFIED WORKING (diagnosis) |
| Services and courses: the CMS now controls the live pages | VERIFIED WORKING |
| Safe import of existing content (no duplicates, identical render) | VERIFIED WORKING |
| New CMS services and courses get their own pages and join the sitemap | VERIFIED WORKING |
| Blog archive, restore and delete | VERIFIED WORKING (needs 1 production migration) |
| Team, testimonial and client publishing bug fixed | IMPLEMENTED — NOT VERIFIED |
| Grouped admin navigation, mobile drawer, dashboard | VERIFIED WORKING |
| Three-pane editor, rich-text editor, bulk actions, column sorting | NOT IMPLEMENTED |
| GTM (consent-gated, single load) | VERIFIED WORKING locally · CONFIGURATION REQUIRED in production |
| GA4 through GTM, page views, SPA page views, events | VERIFIED WORKING locally · CONFIGURATION REQUIRED in production |
| Integration statuses (never green just because an ID is saved) | VERIFIED WORKING |
| Media uploads on Vercel | CONFIGURATION REQUIRED (no persistent storage) |

## 2. Phase 1 audit: why the CMS could not display or manage existing data

1. **The production CMS is empty.** A read-only count on 2026-12-10 found 0 rows in `CmsPage`, `CmsEntry`, `CmsMedia`, `CmsMenu`, `CmsForm`, `CmsSubmission` and `CmsRevision`. There are also 0 `Article`, 0 `Lead` and 1 `User`.
2. **The public website never read the CMS for its main pages.** Every page is hardcoded in `src/app/(site)/**` and `src/lib/content/*`. This includes the 5 technology services, the 5 academy programmes and workshops, home, about and contact. The CMS could create and edit records, but nothing connected those records to the existing pages. Editors therefore saw an empty CMS while the site was full of content.
3. **The service and course schemas did not match the live templates.** Even a filled-in service or course record had nowhere to go: its fields (description HTML, curriculum, eligibility…) did not correspond to what the templates render.
4. **Team, testimonial and client entries could never be published.** Publishing requires an "approved = yes" field, but that field was missing from the three type definitions. The save step drops unknown keys, so the confirmation could never be stored.

No records were created to make the CMS look populated.

## 3. Existing data inventory (production, read-only)

| Data | Where it lives | Count |
|---|---|---|
| Service pages (5) | `src/lib/content/technologies.ts` | built-in |
| Programme and workshop pages (4 + AI Finishing School) | `src/lib/content/programmes.ts`, hand-built page for AI Finishing School | built-in |
| Other public pages (home, about, contact, divisions, privacy…) | page files under `src/app/(site)` | 20 routes in `src/lib/routes.ts` |
| CMS pages, entries, media, menus, forms, submissions | PostgreSQL (Neon) | all 0 |
| Blog articles | PostgreSQL `Article` | 0 |
| Leads | PostgreSQL `Lead` | 0 |
| Migrations applied | `_prisma_migrations` | 15 (`20261213090000_article_archive` from this work is not applied yet) |

## 4. CMS operations by module

| Module | Operations | Status |
|---|---|---|
| Services | List, search, status filter, server pagination; create, edit, save; publish, unpublish, archive, delete (confirmed); order field; import built-in; link to live page; unsaved-changes warning | VERIFIED WORKING |
| Courses | Same as services, including import (4 programme/workshop pages; AI Finishing School is hand-built and excluded) | VERIFIED WORKING (import, publish, identical render); edit flow shared with services |
| Blog | List, search, status filter, pagination; create; edit; review, approve, publish, schedule; categories, tags, featured image with credit, preview (from the earlier blog-engine work) | VERIFIED WORKING (earlier pass) |
| Blog: archive, restore, delete | New `ARCHIVED` status (kept, hidden from the site). Restore returns the article as a draft. Permanent delete is confirmed and allowed only when not live. A research topic that produced the article is kept. | VERIFIED WORKING locally; needs migration `20261213090000_article_archive` |
| Pages | Search, filter, pagination, create, edit sections, duplicate, delete, preview, submit/review, publish, schedule, unpublish, archive, restore, revisions, slug rules | Existing; IMPLEMENTED — NOT VERIFIED in this pass |
| Media | List, upload, search, preview, alt text and caption, replace, delete with a reference check (blocked while in use), now with a confirmation | Existing; IMPLEMENTED — NOT VERIFIED in this pass. The URL is shown; there is no copy button (PARTIALLY IMPLEMENTED). Production storage: CONFIGURATION REQUIRED (section 15). |
| Menus | Create, edit, nested items, move up/down, activate/deactivate (built-in navigation when none is active), delete | Existing; IMPLEMENTED — NOT VERIFIED in this pass |
| Forms and submissions | Form builder; submissions list, search, filter, status, notes, CSV export | Existing; IMPLEMENTED — NOT VERIFIED in this pass |
| Team, testimonials, clients | The approval field was added, so these can now be published once approval is confirmed | IMPLEMENTED — NOT VERIFIED |

## 5. CMS → public site: route map

Each public route and its content source is now listed in the admin under **CMS overview → "Where each page's content comes from"** (verified in the browser).

| Route | Content source |
|---|---|
| `/technologies/{artificial-intelligence, software-engineering, embedded-systems, industrial-automation, digital-transformation}` | Built-in template. A **published** CMS service with the same slug replaces its text field by field; an empty field keeps the built-in text. |
| `/academy/programmes/{four-week-ai-training, software-development-training}`, `/academy/workshops/{two-day-ai-workshop, college-workshops}` | Built-in template, with field-by-field override from a published CMS course |
| `/technologies/<new-slug>` | A published CMS service that does not match a built-in page (`src/app/(site)/technologies/[slug]`) |
| `/academy/programmes/<new-slug>` | A published CMS course that does not match a built-in page |
| `/<any-other-path>` | Published CMS pages (existing catch-all). CMS pages can never shadow an existing route. |
| `/blog`, `/blog/<slug>` | Blog articles |
| Everything else (home, about, contact, divisions, privacy…) | Built-in code; SEO title and description can be overridden in the SEO Engine (every static page uses `withSeoOverrides`) |

How it works: `src/lib/cms/live-content.ts` holds pure, unit-tested merge functions. `src/lib/cms/live.ts` is a cached loader tagged `cms-entries`. It returns plain data, so icons stay outside the cache. The pages stay statically prerendered (ISR, 1 minute) and fall back to built-in content if the database is unreachable.

## 6. Safe migration workflow (no automatic migration)

1. **Import as drafts:** "Import built-in services/courses as drafts" copies today's text into the CMS. Drafts change nothing on the site. Running it twice imports nothing new: existing slugs are skipped. *Verified: 5 services and 4 courses imported; the second run imported 0.*
2. **Visual comparison:** after import, and again after publishing every entry, all 9 pages were compared with their pre-import versions. The comparison covered the HTML body without scripts, `<title>`, meta description, canonical, robots and every JSON-LD block. *Verified: all 9 identical, both times.*
3. **Edit:** a published entry's field change is live on the first request after saving. *Verified with a headline change; title, description and canonical stayed unchanged.*
4. **Rollback:** unpublishing or archiving an entry returns the page to its built-in content, so the URL never breaks. *Verified: identical to the original.* Every save also creates a revision.

## 7. Admin redesign

| Item | Status |
|---|---|
| Grouped navigation: Overview · Website Management · SEO & Growth (incl. AI Blog Automation) · Integrations (Tag Manager & GA4, Search Console, AI providers, Storage & email, Integration audit) · System; 36 entries, no duplicates, current page highlighted | VERIFIED WORKING |
| Mobile: drawer with backdrop; closes on navigation, Escape and backdrop; body scroll locked | VERIFIED WORKING |
| No horizontal overflow at 390 px: dashboard (an overflow was found and fixed), services, blog, tracking, integrations | VERIFIED WORKING |
| Dashboard: real counts (CMS pages by status, blog posts, services and courses with CMS entry counts, media, new and total submissions, active menus, unpublished entries) plus 8 permission-aware quick actions | VERIFIED WORKING |
| Lists: search, status filter, server-side pagination, empty states | Existing (services, courses, blog, pages, media, submissions) |
| Column sorting, bulk actions | NOT IMPLEMENTED |
| Loading skeletons | PARTIALLY IMPLEMENTED (analytics and keywords only) |
| Confirmations for destructive actions | Media delete, entry delete, article archive and delete. `ActionForm` gained a `confirm` option for reuse. |
| Unsaved-changes warning | Entry editor: VERIFIED WORKING. The page editor already saves before transitions. |
| Three-pane editor, rich-text (WYSIWYG) editor | NOT IMPLEMENTED |
| Public website redesign | Not done, as instructed. Templates only hide sections that are empty, which never happens for built-in pages. |

## 8. Google Tag Manager

- **ID:** `GTM-W9Q6P9FJ` (published container, version 1). Format-validated (`GTM-` + 4–12 characters).
- **Where it comes from:** the admin setting under **Integrations → Tag Manager & GA4**, then the build-time `NEXT_PUBLIC_GTM_ID` as fallback. Production has neither yet; see section 15.
- **Loading:** only after the visitor accepts cookies. One inline loader with a guard against a second load. Added in the public site layout only, so every public route is covered and admin is not. *Verified: no request before consent; none after declining; exactly one `gtm.js` after accepting; still one after client navigation.*
- **Consent Mode:** defaults are analytics granted, ad storage, ad user data and ad personalisation denied. *Verified in the dataLayer.*
- **noscript iframe: NOT IMPLEMENTED, on purpose.** A noscript iframe loads before, and regardless of, consent, and cannot honour the opt-in.
- **Disable switch:** *Verified: with tracking disabled nothing loads and no consent banner is shown.*

## 9. Google Analytics 4

- **ID:** `G-G2H9S95X1J`, delivered **through the GTM container** (its Google tag is bundled in `gtm.js`). The direct `gtag.js` path is used only when there is no container, so GA4 never loads twice. *Verified: one GTM script, no direct GA4 tag.*
- **Invalid environment value:** the local `NEXT_PUBLIC_GA4_ID` holds `GTM-WZMK333G`. That is a container ID (an empty container), not a GA4 ID. It is reported as INVALID ID and never loaded.
- **Events: VERIFIED WORKING** locally. The test intercepted every hit to Google and aborted it, so no test data was sent.
  - `page_view` on load.
  - `page_view` on client-side (SPA) navigation, through the container's history-change listener.
  - `cta_click`: enquiry and contact links; `tel:`/`mailto:` links are reported by type only; anything marked `data-cta`.
  - `contact_form_submit` with `enquiry_type`.
  - `service_enquiry`: a contact form with type "Technology project".
  - `technology_enquiry`, already existing.
  - `form_start`: GA4's automatic form interaction event.
- **Implemented earlier, not re-verified in this pass:** `whatsapp_click`, `academy_enquiry`, `course_registration`, `innovation_enquiry`.
- **NOT IMPLEMENTED:**
  - `internship_enquiry`: the site has no internship form or offer.
  - A separate `consultation_request`: "Request a Consultation" leads to the contact form, so it is measured as `cta_click` plus `contact_form_submit`.
- **Personal data:** form events fire only after a real successful delivery, and carry no form values. *Verified: no name, e-mail or phone number in any hit.*
- **Note:** one submission sends `contact_form_submit`, `technology_enquiry` and `service_enquiry`. Mark only one of them as a key event in GA4 to avoid counting conversions twice.
- Google also sends each hit to `www.google.com/g/collect`. This is Google's normal dual send, not a duplicate implementation.

## 10. Integration settings and statuses

**Integrations → Tag Manager & GA4** (`/admin/seo/tracking`) shows each tag with one of these statuses:

| Status | When it shows |
|---|---|
| CONFIGURATION REQUIRED | No ID is set |
| INVALID ID | The ID has the wrong format; a GTM ID in the GA4 field is rejected with an explanation |
| DISABLED | The admin switch is off |
| CONFIGURED | The ID is saved and valid, and nothing has confirmed it yet |
| INSTALLED — NOT VERIFIED | "Check the live site" found the ID in the live HTML |
| VERIFIED WORKING | A real visitor's browser confirmed the tag running within the last 7 days |
| FAILED | The live check did not find the tag |

How the browser confirmation works:
- For GTM, the container must have registered itself.
- For GA4, the tag must have answered a `get` command for that measurement ID. The answer itself is discarded.
- The confirmation is sent once per browser session.
- The server accepts only IDs that match the current configuration, and throttles repeat reports.

*Verified:* invalid IDs are rejected, saved IDs show CONFIGURED (not green), the status becomes VERIFIED WORKING only after a browser loaded the tags, and DISABLED when switched off. The page also warns when the container does not send to the configured GA4 ID. Saving requires the Super Admin credentials permission, and every save is audited.

## 11. Tracking validation summary

The local browser suite (`analytics.cjs`) passed 24 of 24 checks. Production behaviour cannot be verified until the IDs are saved in production; see section 15.

## 12. Performance

- Service and course pages are still **statically prerendered** (build output `○`, revalidate 1 minute). CMS reads are cached by tag, and the cache is cleared on save, so edits show on the next request without making pages dynamic.
- Admin lists use server-side pagination (25 per page) and select only the columns they need. Nothing loads whole tables.
- The dashboard counts use a cached summary (1 minute, cleared on CMS changes).
- No SEO or AI jobs were added to CMS request paths. Content changes still reach the SEO engine only through the existing outbox.

## 13. SEO engine and SEO protection

- The SEO engine, Gemini/Groq/Tavily integrations, automations, permissions and authentication are unchanged.
- The 9 built-in service and course pages are byte-identical (body without scripts, title, description, canonical, robots, JSON-LD) before and after import and publish.
- New CMS services and courses get a canonical URL, a `Service`/`Course` schema, index/follow, and a sitemap entry. Built-in pages are never listed twice in the sitemap.
- Published CMS pages are now included in the sitemap; previously they were missing. Unlisted pages are excluded.
- Unknown service or course slugs render the not-found page with `noindex`. Under Cache Components, the very first request for a new unknown slug streams with HTTP 200 before later requests return 404. The existing `/blog/<slug>` route behaves the same way. This is pre-existing, and harmless for indexing because of the `noindex`.

## 14. Tests run

| Suite | Result |
|---|---|
| Unit tests (`npm test`), including 10 new ones for the merge functions, the import round trip, CMS field limits, `resolveTracking` and `tagStatus` | 69 / 69 pass |
| Real programme data round trip: each of the 4 imports renders identically, fits the field limits and contains no blocked claims | pass |
| Browser: CMS and admin (`cms.cjs`, local production build) | 68 / 68 pass |
| Browser: GTM/GA4 (`analytics.cjs`) | 24 / 24 pass |
| TypeScript (`tsc --noEmit`) | clean |
| ESLint on `src` | 0 errors. Three errors already at HEAD were fixed (impure render, unescaped apostrophe, `<a>` used for internal links). `tests/perf/perf.js` still has 4 `require()` errors that were already there (a standalone Node script). |
| Production build | succeeds |

## 15. Required actions and remaining work

**Before or with the deploy (production database):**
1. Apply migration `20261213090000_article_archive`. It adds one enum value `ARCHIVED` to `ArticleStatus`; it is additive and changes no data.

**After the deploy (admin, Super Admin):**
2. Open **Integrations → Tag Manager & GA4**, enter `GTM-W9Q6P9FJ` and `G-G2H9S95X1J`, keep "Tracking enabled" on, and save. Then press **Check the live site**.
   - Expect INSTALLED — NOT VERIFIED.
   - After a real visit that accepts cookies, expect VERIFIED WORKING.
3. Optionally correct the Vercel environment variables. `NEXT_PUBLIC_GA4_ID` should not hold a GTM ID; the admin setting takes precedence either way.
4. Optionally run "Import built-in services/courses as drafts", then publish the entries that should become editable.

**Manual checks in Google's own tools (cannot be done from code):**
5. In GTM, check the container's Google tag setting **"Include user-provided data from your website"** (automatic user-provided data collection). It was found enabled when the container was analysed earlier. Turn it off unless it is wanted; the site does not intend to send personal data.
6. In GA4, mark one enquiry event as a key event (see section 9), and confirm that enhanced measurement "page changes based on browser history events" stays on.

**Configuration required:**
7. **Media storage:** uploads are written to the server disk (`CMS_MEDIA_DIR`), and Vercel's disk is temporary. Uploads can fail or disappear after a redeploy. Object storage (for example Vercel Blob) is needed before media uploads are used in production. The Media page and the Integrations page now say so.
8. **Enquiry delivery:** form events fire only after a successful delivery. If production has no `ENQUIRY_WEBHOOK_URL` or Resend configuration, the form tells visitors it was not sent, and no submit event fires.

**Not implemented (future work):**
- Three-pane editor with a rich-text (WYSIWYG) editor.
- Bulk actions and column sorting on admin tables.
- Skeletons for every list.
- A copy-URL button in the media library.
- `internship_enquiry` and a separate `consultation_request` event.
