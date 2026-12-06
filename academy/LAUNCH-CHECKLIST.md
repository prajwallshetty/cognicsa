# Launch checklist — Cognicsa Academy

## A. Blockers: supply verified information (`src/lib/site.ts`)
- [ ] Public enquiry email confirmed (currently `academy@cognicsa.com` placeholder)
- [ ] Verified WhatsApp Business number → `NEXT_PUBLIC_WHATSAPP_NUMBER`
- [ ] Verified phone, address, business hours (publish only a real, operating location)
- [ ] Google Business Profile created/verified → `googleBusinessProfileUrl`, review link, `mapEmbedUrl`, `geo`
- [ ] Verified social profile URLs (empty list renders none)
- [ ] Form delivery configured (`RESEND_*` or `ENQUIRY_WEBHOOK_URL`) and a real test submission received
- [ ] Privacy Policy and Terms reviewed by a lawyer (currently drafts)

## B. Content sign-off
- [ ] Academy lead approves each programme's syllabus, weekly outcomes, durations, eligibility, assessment and certificate criteria
- [ ] Fees and batches added to `courses.ts` when confirmed (never publish stale dates)
- [ ] Subject expert reviews each of the 12 articles → set `reviewedBy` and `updated`
- [ ] Add faculty profiles (verified, with consent) to `people.ts` → `/faculty` becomes indexable and enters the sitemap
- [ ] Add student projects and testimonials only with written consent
- [ ] Replace code-drawn visuals with real classroom/faculty/student photos where available (+ alt text)
- [ ] Publish 2–4 new reviewed articles per month rather than bulk-generating

## C. Deploy
- [ ] Deploy `academy/` (root directory) to the host; HTTPS
- [ ] `NEXT_PUBLIC_SITE_URL=https://cognicsa.com` and `NEXT_PUBLIC_BASE_PATH=/academy` (production only; previews get `Disallow: /` automatically)
- [ ] Route `cognicsa.com/academy/*` to this app (root app `ACADEMY_ORIGIN` rewrite, or reverse proxy) — see README → *Hosting at cognicsa.com/academy*
- [ ] Remove or redirect the root app's own `/academy/*` pages once the proxy is live (avoid duplicate content)
- [ ] Link from the corporate site (`cognicsa.com`) to the Academy with descriptive anchor text

## D. Verify on the live host
- [ ] `curl -I https://cognicsa.com/academy` → 200, no `noindex`, `robots.txt` shows `Allow: /` and the sitemap
- [ ] `/sitemap.xml` lists 38 URLs on the canonical host (no `/faculty` until populated)
- [ ] View-source: one `<h1>`, canonical, OG/Twitter, JSON-LD on key pages
- [ ] Google Rich Results Test: `/courses/ai-finishing-school` (Course), `/learn/what-is-generative-ai` (Article), `/` (Organization, FAQ), breadcrumbs
- [ ] URL Inspection (Search Console): home, a course, an article → “URL is on Google” after indexing request
- [ ] PageSpeed Insights mobile + desktop on `/`, a course and an article; fix any regression
- [ ] Real WhatsApp tap test on a phone: floating button and a course button open the right prefilled chat
- [ ] Submit each form once from a phone; confirm receipt and that the visitor sees the success state

## E. Analytics and Search Console
- [ ] Verify property (DNS) in Google Search Console; submit `https://cognicsa.com/academy/sitemap.xml`
- [ ] Create GTM container + GA4; set `NEXT_PUBLIC_GTM_ID`; in GTM create GA4 events from the dataLayer events `whatsapp_click`, `generate_lead`, `counselling_request`, `workshop_enquiry`; mark `generate_lead` and `counselling_request` as key events
- [ ] Optional: Meta Pixel inside GTM or `NEXT_PUBLIC_META_PIXEL_ID` (fires `Lead` on admissions/counselling)
- [ ] Test the consent banner: nothing loads before “Accept”

## F. Keyword plan (validation status)
No keyword-research data source was available in the build environment, so **search volume and competition have not been validated and none is claimed**. Validate with Google Keyword Planner / Search Console before investing further. Map of themes → page (each page targets one intent; Bengaluru appears naturally, not repeated):

| Theme | Page |
| --- | --- |
| AI course in Bengaluru / Bangalore, AI training | `/`, `/courses` |
| Machine learning course in Bengaluru | `/courses/ai-machine-learning` |
| Generative AI course | `/courses/generative-ai` |
| AI Finishing School | `/courses/ai-finishing-school` |
| Practical AI training / AI for beginners | `/courses/four-week-ai-training` |
| Python course in Bengaluru | `/courses/python-programming` |
| AI developer training | `/courses/ai-machine-learning`, `/courses/generative-ai` |
| AI training for college students | `/workshops/college-ai-workshops`, `/workshops/two-day-ai-workshop` |
| Informational (top of funnel) | `/learn/*` |

After launch: review Search Console queries after 4–8 weeks, then refine titles, add FAQs from real questions, and expand articles that earn impressions. Do not create city pages for places where the Academy has no real presence.

## F. SEO Engine (admin)
- [ ] PostgreSQL provisioned; `DATABASE_URL`, `CREDENTIALS_ENCRYPTION_KEY` (backed up securely), `ADMIN_SETUP_TOKEN`, `CRON_SECRET` set; `npm run db:migrate` run
- [ ] First Super Admin created at `/academy/admin/setup`; `ADMIN_SETUP_TOKEN` then removed; strong unique passwords for every user
- [ ] Groq API key added (Settings → Integrations → Groq) and *Test connection* passes; models chosen for research/writing/audit; monthly limit and model prices entered
- [ ] Optional: DataForSEO (keyword volume/difficulty) and Tavily (sources for articles) connected
- [ ] Google OAuth client created; redirect URI `https://cognicsa.com/academy/api/google/callback`; account connected; Search Console and GA4 properties selected; first syncs succeed
- [ ] Cron calling `/academy/api/cron/tick` every 5–15 minutes returns 200
- [ ] Automations enabled deliberately (all start off); weekly draft count chosen; failure notifications (`NOTIFY_*`) verified with a forced failure
- [ ] First crawl run; critical/high issues triaged; proposed title/description fixes reviewed before approval
- [ ] A human reviews every AI draft before publishing (check facts, claims, fees, outcomes; no guarantees) and sets the reviewer
- [ ] Root `robots.txt` references the Academy sitemap and disallows `/academy/admin`
- [ ] `/academy/admin` returns `noindex` and is not in any sitemap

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
- [ ] `https://<host>/academy/admin` (or `/admin` if `NEXT_PUBLIC_BASE_PATH=""`) shows the sign-in page; unauthenticated `/admin/dashboard`, `/admin/seo`, `/admin/analytics`, `/admin/settings/*` all redirect to it
- [ ] If the site is served from a subdomain root (e.g. academy.cognicsa.com), `NEXT_PUBLIC_BASE_PATH` is set to an empty value **at build time** and `NEXT_PUBLIC_SITE_URL` is that origin; otherwise the app lives under `/academy`
- [ ] `/admin/settings/environment` shows no *Required and missing* variables and *Run validation* passes
- [ ] Dashboard shows PostgreSQL and Prisma connected and no pending migrations
- [ ] Google OAuth client saved (or env vars set), redirect URI from the Integrations page registered in Google Cloud
