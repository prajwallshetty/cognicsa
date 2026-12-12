# AR / VR / XR & Spatial Computing programme: implementation report

**Date:** 12 December 2026 · **Branch:** `claude/zen-lovelace-bqkekl`
**Page:** `https://cognicsa.com/academy/programmes/ar-vr-xr-spatial-computing`

The programme is built into the existing Cognicsa Next.js application. It uses the existing CMS, enquiry and lead system, analytics, sitemap and SEO engine. It adds no separate website, admin panel, CRM, SEO engine, scheduler or database table.

---

## 1. What was built

### Public page

The page lives at `/academy/programmes/ar-vr-xr-spatial-computing`. Before adding it I checked for an existing XR route or content; there was none.

| Brief section | Where it is on the page |
|---|---|
| Hero | Light gradient and grid background with an inline-SVG "spatial" illustration (a wireframe cube, an orbit and AR marker brackets). Motion is CSS only and respects reduced-motion settings. There is no video, WebGL or canvas. Headline: "BUILD THE NEXT DIMENSION." Buttons: "Explore the Curriculum" and "Enquire About the Programme". |
| Overview | Explains the foundations → core → advanced specialisations → capstone structure. It says plainly that nobody masters every XR technology in a short course. |
| Who should join | Interactive, keyboard-accessible tabs for three audiences: Students & fresh graduates, Working professionals & industry engineers, and Startup founders & entrepreneurs. Each tab shows its outcomes and recommended modules; a module link opens that module in the curriculum. |
| What you will learn | Six cards. |
| Curriculum | The 12 brief modules in an accordion. Each has a stage, topics and a practical. A stage filter and a progress rail ("Module N of 12") sit above it. All module text is in the HTML, so search engines can read it. |
| AR, VR, MR/Spatial, Babylon.js & WebXR, 3D modelling, 3D printing, AI + XR, Industrial XR | Eight topic sections. Babylon.js and WebXR get a wide, highlighted card that also covers Unity and Unreal and when to choose each. Scope notes say MR is practised "on supported hardware where available", and that 3D printing hands-on work covers only confirmed lab equipment (other processes are taught as theory). The industrial section says live industrial integrations are not part of the programme. |
| Projects | Ten capstone cards labelled "Example 01" to "Example 10". The section states that they are learning projects, not Cognicsa products. |
| Lab | Headed "Build in our XR & Digital Fabrication Lab", grouped into XR hardware, 3D production and Software. **All hardware defaults to "Being confirmed".** An item shows "Available" only when an editor sets it to Available in the CMS. |
| Methodology | Six steps, the three pathways (Foundation, Professional, Innovation & Product Development) with indicative durations, and the eight learning-format items. |
| Careers | Six role cards and the line "we do not promise placements". |
| Startup pathway | Founder-focused copy with its own tracked call to action. |
| Faculty | **Hidden** until an editor adds a real person and sets "This person agreed to be listed" to yes. No faculty were invented. |
| FAQ | Eight questions. The answers state that there is no placement or job guarantee and that fees are shared during counselling. |
| Enquiry | The existing enquiry system, with the fields the brief asks for (section 3 below). |
| Final call to action | Dark navy band with the enquiry and WhatsApp buttons. |

The page also has breadcrumbs, related-programme links (the AI Finishing School is linked first) and one H1. All of its components are reusable and live in `src/components/templates/xr/`.

### Discovery and internal links

- **Sitemap:** the page is in `src/lib/routes.ts`, which feeds `sitemap.xml`. It appears exactly once.
- **Programmes listing (`/academy/programmes`):** a new card sits below the AI Finishing School flagship card. The AI Finishing School stays first.
- **Footer:** the Academy column links to the page.
- **Other programme pages:** their "Other programmes" lists include it.
- **Enquiry dropdown:** the Academy enquiry form's programme list includes "AR / VR / XR & Spatial Computing".

### SEO on the page

| Item | Value |
|---|---|
| Title | `AR VR XR Course in Bangalore \| Spatial Computing & 3D Printing \| Cognicsa` |
| Meta description | As the brief specifies |
| H1 | `AR VR XR & Spatial Computing Course in Bangalore` (the only H1). The large "BUILD THE NEXT DIMENSION." headline is a styled paragraph, so the SEO heading is not displaced. |
| Canonical | `/academy/programmes/ar-vr-xr-spatial-computing` (absolute on the live domain) |
| OG / Twitter | Title, description and the site share image. An editor can set a dedicated sharing image in the CMS. |
| Structured data | `Course` (EducationalOrganization provider linked to the site Organization, 12 `syllabusSections`, a CourseInstance in Bengaluru), `BreadcrumbList`, `WebPage`, `FAQPage`. The site-wide `Organization` node is not duplicated. There are no ratings, reviews, offers, prices or accreditation. |
| FAQPage | The markup is valid because the questions and answers are visible on the page; this matches the site's other programme pages. Google currently shows FAQ rich results only for authoritative government and health sites, so do not expect a rich result. The markup is harmless and can be removed if preferred. |

The SEO Engine's approved title and description overrides still apply to this page through `withSeoOverrides`.

---

## 2. CMS management (existing CMS, no new admin panel)

There is a new structured content type, **"Programme page"**, in the existing schema-driven entry engine. It appears as the *Programmes* tab under `/admin/cms`. Every part of the page is a field:

- SEO title and description, H1, social image
- eyebrow, title, subtitle, positioning line, hero headline, text and image (with alt text), button labels
- overview, duration and learning format
- audience pathways (outcomes, recommended module numbers)
- "What you will learn", the learning pathways and the curriculum modules (stage, topics, practical)
- the eight topic sections, editable one at a time
- projects; lab items (group, detail/specification, availability, hands-on/demonstration/theory)
- methodology, careers and the startup pathway
- faculty (with a consent flag), FAQs, the final call to action and related links

**How editors use it:** open *CMS → Programmes* and click **"Edit the AR / VR / XR page"**. This creates a *draft* entry pre-filled with exactly the text the site shows today. Edit it, then **Publish**. Saving a published entry updates the live page immediately, through the existing `cms-entries` cache tag. Every change is versioned in the existing revision history.

**Safeguards:**

- Any field left empty falls back to the built-in text, so the page never renders half-empty.
- Publishing is refused if the text contains a placement or job guarantee, or an unverified approval or certification claim. This reuses the CMS's existing claim checker.
- Related links must be site paths; external links are dropped.
- Unapproved faculty are never shown.

The page content model is not hardcoded into the template. The defaults live in a typed module, `src/lib/content/xr-programme.ts`, which merges any published CMS data over them. The template renders only that merged content.

---

## 3. Enquiries, leads and analytics (existing systems)

- **Form fields:** full name, email, phone, current role/course, "I am a" (Student / Working Professional / Startup Founder / Other), interested pathway, preferred learning mode, message (optional), and consent.
- **Validation:** the same zod schemas run in the browser and on the server, with the existing field-error display and focus handling.
- **Spam protection:** the existing honeypot, minimum fill time and rate limit.
- **Delivery:** the existing `submitEnquiry` and `deliverEnquiry` path, with success and error states and a mobile layout.
- **Lead record:** the existing anonymous `Lead` row, `kind=admissions`, `course="AR / VR / XR & Spatial Computing"`, with page, channel and UTM campaign attribution. No name, email or phone is stored on the lead.
- **No CRM was added.** Leads appear wherever Academy admissions already appear.
- **New analytics events:** `form_start` (first interaction) and `form_submit` (after successful delivery, carrying only the selected audience and pathway, which are fixed options). The page's calls to action carry `data-cta` ids, so the site-wide `cta_click` listener reports them once each, in the shared format (`cta_id`, `cta_text`, `link_path`, `page_path`). Both new events are in the event catalogue and the Tracking diagnostics page.
- **Existing events still fire:** `whatsapp_click`, `contact_form_submit`, `course_registration` and `academy_enquiry`. All events are consent-gated, and none carries personal data. The e2e suite checks the dataLayer for names, emails, phone numbers and messages.

---

## 4. SEO engine integration (existing engine, no new scheduler)

| What | How it is wired in |
|---|---|
| Programme priority | `src/lib/seo/programme-priority.ts`: AI Finishing School is rank 1, AR / VR / XR is rank 2, within the Academy pillar of `pillars.ts` (see below). A strategy guardrail tells the AI prompts that the AR / VR programme must not displace the AI Finishing School. |
| Keyword research | A new strategy area, "AR / VR / XR & Spatial Computing", seeds the 15 primary keywords from the brief into the existing keyword engine. The existing `keyword_maintenance` job then classifies, deduplicates and scores them. |
| Landing-page mapping | XR queries map to the programme page in the keyword rules. Finishing-school queries still map to the AI Finishing School. |
| Content gaps | Each run of the existing `content_gap_analysis` job adds at most two of the 12 supporting-article topics from the brief to the content plan, at priority 3. That keeps them behind priority-1 and priority-2 plans and stops them flooding the queue. Duplicates are skipped by the existing similarity check; a unit test confirms the 12 topics are mutually distinct. The topics then go through the normal briefing, drafting and quality checks. **Nothing is published by this.** XR guardrails were added to the prompts: no mastery claims, no unconfirmed hardware, no live industrial integrations, partnerships or placements. |
| Internal linking | The programme is an offering in the catalogue, so articles can link to it using anchors such as "AR VR course" and "WebXR development course". |
| Monitoring dashboard | New page *SEO → AR / VR / XR programme* (`/admin/seo/programmes`), plus a card on the SEO overview (details below). |
| Automations | None added. The e2e test asserts that no XR automation exists. |

The monitoring dashboard shows:

- Search Console clicks, impressions, CTR and position for the page, compared with the previous period
- GA4 landing sessions and organic sessions
- programme enquiries by channel
- the target keywords, each with clicks, impressions, CTR and position, whether it lands on the programme page or another page, and its tracked status and priority
- the queries that show the page
- supporting articles: plans, drafts, and published articles with their own clicks, impressions and sessions
- the last Search Console and GA4 sync
- the CMS status
- the pillars, the programme priority and the jobs that serve it

All figures come from stored GSC, GA4 and lead data. Empty sources are shown as unavailable, not as zero.

### Schedule and publishing policy (checked against the merged code)

I merged this work with the latest branch, which added an SEO campaign autopilot, the three-pillar model (`src/lib/seo/pillars.ts`) and a publishing centre. The two claims in the brief match that code, and the programme plugs into it as follows.

1. **09:00 and 21:00 IST runs.** The cron tick starts the SEO campaign in the 09:00 and 21:00 IST slots (`ist-schedule.ts`, `autopilot-config.ts`). The autopilot is **off by default** and an administrator turns it on in *SEO Automation*. I added no scheduler. The campaign picks up the AR / VR keywords through the pillar seeds, and the programme dashboard shows the configured slots and whether the autopilot is running.
2. **Automatic publishing.** When the autopilot is enabled with auto-publish on (the default once enabled), validated content is published without an approval queue. It must first pass the existing safety checks (`validateAutoPublishSafety`: quality threshold, no unverified claims or guarantees, no duplicate titles, no keyword stuffing, no unsafe HTML) and the quality gate. I did not create a new policy.
   - The older weekly `draft_articles` and `content_gap_analysis` workflows still only plan and draft.
   - The XR supporting topics they add go through the same checks as other articles.

**Pillar integration:**

- The programme URL and slug are part of the **Cognicsa Academy** pillar.
- XR terms are Academy match terms.
- `mapKeywordToTargetUrl` sends XR keywords to the programme page.
- Four XR seed keywords are in the pillar seeds at **priority 2**; AI Finishing School seeds stay at priority 1, and the AI Finishing School remains the pillar's primary URL.
- Two guardrails were added to the Academy pillar: no unconfirmed hardware, and no live industrial integrations.
- My earlier duplicate pillar list was removed in favour of `pillars.ts`.
- Unit tests cover all of this.

---

## 5. What still needs configuration or confirmation

1. **Review the draft content.** Module outlines, pathway durations ("about 4, 5 and 6 months"), FAQs and the careers list are drafted from the brief. The Academy team should review them and edit them in the CMS.
2. **Confirm the lab.** Every hardware item (headsets, AR devices, controllers, workstations, FDM and resin printers, scanners, materials) shows "Being confirmed". Software is shown as available because it is freely obtainable. Set each item's availability and specifications in the CMS once it is confirmed. If any listed software is not actually provided, set it to *To be confirmed*.
3. **Faculty.** Add real profiles, with consent, in the CMS. The section stays hidden until then.
4. **"Backed by Technologics Global."** This brand line is not used anywhere on the page or in the site. I did not add it because the relationship is not documented in the codebase. If it is confirmed, it can go in the CMS "Positioning line" or eyebrow field.
5. **Hero and sharing images.** Optional; the SVG illustration and site share image are used until set. Both CMS media-library images and external https images work.
6. **Search Console and GA4.** Connect them and enable the sync automations so the dashboard fills. The page is new, so expect weeks before Google reports impressions; nothing here claims indexing or ranking.
7. **Automations.** Enable the SEO campaign autopilot (09:00 and 21:00 IST) and, if wanted, the `keyword_maintenance` and `content_gap_analysis` workflows, so the XR keywords are seeded and topics are planned. Decide whether auto-publish should stay on.
8. **WhatsApp.** The page uses the existing Academy WhatsApp context and message.

---

## 6. Verification

The e2e suites below run the production build (`next build && next start`) against PostgreSQL with stand-in Google and AI servers. Those stand-ins prove the application's behaviour, not Google's.

- **New suite `tests/e2e/xr.js`: 63/63.** It covers:
  - the page's exact title, description, canonical, OG/Twitter, single H1, JSON-LD (Course with 12 syllabus sections, BreadcrumbList, FAQPage, no ratings or offers) and section order
  - 12 modules each with a practical, 10 example projects, 3 pathways, hardware not shown as available, no prohibited claims, hidden faculty, alt text, no video or canvas
  - the audience tabs, module deep links, stage filter and accordion
  - the `cta_click`, `form_start` and `form_submit` events, with no personal data in the dataLayer
  - validation, success state, webhook delivery and the anonymous admissions lead with page attribution
  - the sitemap entry, robots.txt, listing order (AI Finishing School first) and footer link
  - the CMS flow: create from defaults → a draft does not change the page → publish replaces the text → a save updates the live page → a placement guarantee is refused → a CMS-confirmed lab item shows as available
  - the dashboard's empty states, then real GSC and GA4 figures
  - the 15 XR keywords seeded through the existing cron job, and no new automation
- **New unit tests `tests/unit/xr-programme.test.ts`:** 7 tests covering content merging, claim safety, faculty consent, link filtering, priority order, keyword mapping and topic distinctness. The full unit run, including the merged upstream tests, is 89/89.
- **Regression suites:** see section 7.
- `tsc --noEmit` is clean. ESLint on the changed files reports 0 errors; the only warnings are pre-existing ones. The production build succeeds.
- **Migrations:** none were needed. The new content type uses the existing `CmsEntry` table.

---

## 7. Regression results

These are the results on the merged branch. Upstream commit 76c062a (the other session's publishing centre and SEO overview redesign) was also tested **on its own, without this work**, to tell new failures from failures it already had.

| Suite | This branch | Upstream 76c062a alone | Notes |
|---|---|---|---|
| xr (new) | **63/63** | — | |
| ai | **77/77** | — | |
| growth | **89/89** | — | |
| analytics | **88/88** | passes | The course table now has six Academy rows instead of five; the expected count was updated. |
| e2e | 46/48 | 46/48 | Same two failures: the old SEO overview labels, which upstream replaced. |
| cms | 123/125 | 123/125 | Same two failures upstream: media delete, and the sitemap now changing during the run. |
| visibility | 73/74 | fails | The one failure is the old overview card that upstream removed. The URL counts were updated from 20 to 21 for the new page. |
| admin | harness timeout | same | Upstream's navigation redesign broke the old navigation test. |
| google | harness timeout | same | Upstream's tracking page redesign broke the old test. |

**No failure is caused by the AR / VR / XR work.** The remaining failures are old tests that upstream's UI redesign broke; they should be updated by whoever owns that redesign. Unit tests: 89/89.

---

## 8. Files

**New:**

- `src/lib/content/xr-programme.ts`: content model, defaults, CMS merge
- `src/lib/content/xr-programme-data.ts`: cached loader
- `src/components/templates/xr/`: `xr-programme-page.tsx`, `audience-selector.tsx`, `curriculum.tsx`, `hero-visual.tsx`, `tracked-cta.tsx`
- `src/app/(site)/academy/programmes/ar-vr-xr-spatial-computing/page.tsx`
- `src/lib/seo/programme-priority.ts`
- `src/lib/seo/xr-performance.ts`
- `src/app/admin/(panel)/seo/programmes/page.tsx`
- `tests/e2e/xr.js`
- `tests/unit/xr-programme.test.ts`

**Changed:**

- **CMS:** `entry-types.ts` (Programme page type), `entries.ts` (claim check on publish), the admin CMS tabs, list page, editor note and actions (create from defaults)
- **Enquiry and analytics:** enquiry `schemas.ts`, `actions.ts` and `enquiry-form.tsx` (new `xr` kind and events); `enquiry-section.tsx`; `analytics.ts` (three events)
- **Routing and listings:** `routes.ts` (sitemap); `catalogue.ts` (offering); the footer, programmes listing and generic programme template (links)
- **SEO engine:** `strategy.ts` (XR area and guardrails), `student-keywords.ts` (page mapping), `content-engine.ts` (programme topics), the SEO overview card and admin navigation
- **Other:** `globals.css` (three small keyframes) and `tsconfig.json` (`allowImportingTsExtensions`, so the pure modules can import each other and still be unit-tested)
- **Tests:** `tests/unit/ai-engine.test.ts` (21 strategy areas) and `tests/e2e/google.js` (nine tracked events)
