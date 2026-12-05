# Cognicsa Academy — academy.cognicsa.com

SEO-first website for **Cognicsa Academy** (Bengaluru-first, India-wide): AI, machine learning, generative AI, Python and software development training.
It lives in `academy/` as its own Next.js app, independent of the corporate site in the repo root, and shares its design tokens.

> The brief wrote the path as `cognicsa.com/accademy`. The canonical host is **`academy.cognicsa.com`** (as stated in the brief), serving routes from `/`. If you also want `cognicsa.com/academy` to work, 301-redirect it to `https://academy.cognicsa.com/`.

## Run

```bash
cd academy
npm install
cp .env.example .env.local   # fill in what you have
npm run dev                   # http://localhost:3000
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
