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
- [ ] Deploy `academy/` (root directory) to the host; DNS `academy.cognicsa.com`; HTTPS
- [ ] `NEXT_PUBLIC_SITE_URL=https://academy.cognicsa.com` (production only; previews get `Disallow: /` automatically)
- [ ] If `cognicsa.com/academy` should reach this site: 301 → `https://academy.cognicsa.com/`
- [ ] Link from the corporate site (`cognicsa.com`) to the Academy with descriptive anchor text

## D. Verify on the live host
- [ ] `curl -I https://academy.cognicsa.com/` → 200, no `noindex`, `robots.txt` shows `Allow: /` and the sitemap
- [ ] `/sitemap.xml` lists 38 URLs on the canonical host (no `/faculty` until populated)
- [ ] View-source: one `<h1>`, canonical, OG/Twitter, JSON-LD on key pages
- [ ] Google Rich Results Test: `/courses/ai-finishing-school` (Course), `/learn/what-is-generative-ai` (Article), `/` (Organization, FAQ), breadcrumbs
- [ ] URL Inspection (Search Console): home, a course, an article → “URL is on Google” after indexing request
- [ ] PageSpeed Insights mobile + desktop on `/`, a course and an article; fix any regression
- [ ] Real WhatsApp tap test on a phone: floating button and a course button open the right prefilled chat
- [ ] Submit each form once from a phone; confirm receipt and that the visitor sees the success state

## E. Analytics and Search Console
- [ ] Verify property (DNS) in Google Search Console; submit `/sitemap.xml`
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
