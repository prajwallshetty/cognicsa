# Cognicsa — cognicsa.com

The corporate website for **Cognicsa**: *Engineering Intelligence. Building What's Next.*
It covers the three divisions: **Technologies**, **Academy** and **Innovations**.

## Stack

- Next.js 16 (App Router, Cache Components, Turbopack) · React 19 · TypeScript
- Tailwind CSS v4. Design tokens live in `src/app/globals.css` (`@theme`).
- shadcn/ui-pattern primitives on Radix UI (`src/components/ui`)
- Framer Motion for animation, Lucide icons, Zod for validation

## Getting started

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build (also type-checks)
npm run lint
```

## Structure

```
src/
  app/                     routes (one folder per page), sitemap, robots, OG image, icons
  components/
    layout/                header (desktop dropdowns), mobile nav, footer, logo
    sections/              reusable page sections (hero, headings, cards, FAQ, CTA, showcases)
    templates/             capability-page template used by the five /technologies/* pages
    forms/                 enquiry form + contact tabs
    motion/                reveal, text reveal, spotlight card, motion provider
    visuals/               code-drawn SVG illustrations (hero, division art)
    ui/                    shadcn-style primitives (button, input, select, checkbox, accordion)
  lib/
    site.ts                company details, navigation, social links  ← edit placeholders here
    content/               all page copy: technologies, academy, innovations
    enquiry/               form schemas (shared client/server), server action, delivery
    seo.tsx, routes.ts     metadata helpers, JSON-LD, sitemap routes
```

## Content that needs confirming before launch

Nothing has been invented: no statistics, clients, testimonials, awards or products. Items that need real information:

| Where | What |
| --- | --- |
| `src/lib/site.ts` | Contact email (placeholder `hello@cognicsa.com`), phone and address (hidden until set), social profile URLs |
| `src/lib/content/innovations.ts` → `products` | Add products as they are released. The showcase renders them with their stage. |
| `src/lib/content/academy.ts` → `scheduledWorkshops` | Public workshop dates. The calendar shows an empty state until you add some. |
| `src/lib/content/academy.ts` → `testimonials` | Verified learner testimonials only. The section is hidden while the list is empty. |
| `src/lib/content/academy.ts` → `courses` | Confirm course durations and modes |
| `/privacy`, `/terms` | Template drafts, marked as such on the page. They need legal review. |
| Imagery | The site uses code-drawn illustrations. Real photography of students and labs can be added with `next/image`. |

## Enquiry forms

There are three forms: general, academy (counselling) and innovation partnership. They are used on `/contact` (tabs, preselected with `?type=academy|partnership`), `/academy`, the Finishing School page, `/academy/workshops` and `/innovations`.

- Client-side and server-side validation use the same Zod schemas.
- Spam protection: a honeypot field, a minimum fill time, and a per-IP rate limit (in-memory, so it is per instance).
- Consent checkbox, plus accessible error and success states.

**Delivery requires configuration.** Copy `.env.example` to `.env.local` and set **one** of these:

- `RESEND_API_KEY` + `ENQUIRY_TO_EMAIL` (+ `ENQUIRY_FROM_EMAIL`): email through Resend
- `ENQUIRY_WEBHOOK_URL`: JSON POST to a CRM, automation tool or function

Without either, nothing is stored or sent. The form says so to the visitor and gives the contact email instead. It never shows a false confirmation.

Also set `NEXT_PUBLIC_SITE_URL` for canonical URLs and the sitemap.

## 21st.dev components

The build environment's network policy blocked `21st.dev`, and the shadcn registry was not reachable either, so no components could be installed from those registries. As the brief allows, I built equivalent components on the same stack (Radix + Tailwind + Framer Motion) and styled them to the Cognicsa tokens:

- spotlight cards (`motion/spotlight-card.tsx`)
- text reveals (`motion/text-reveal.tsx`, `motion/css-word-reveal.tsx`)
- bento grid (`sections/capability-grid.tsx`)
- animated isometric hero (`visuals/hero-visual.tsx`)
- process timeline (`sections/process-steps.tsx`)
- CTA band, accordion FAQ, header with dropdowns, sheet mobile menu, filterable catalogue

If 21st.dev becomes reachable, components can be swapped in section by section.

## Accessibility and performance

- Semantic landmarks, one `h1` per page, and a skip link
- Keyboard-operable menus and tabs, visible focus states
- `prefers-reduced-motion` is respected by both CSS and Framer Motion
- Hero headlines animate with CSS only, so the LCP element paints without JavaScript
- Content revealed on scroll stays visible when JavaScript is disabled
- Every page is statically prerendered. Fonts load through `next/font` and the logo through `next/image`.

## Admin panel, SEO Engine, blog & Analytics

The admin panel (`/admin`), the SEO Engine (`/admin/seo`) and Analytics (`/admin/analytics`) live in this same app and
database, behind a login, with their own root layout (`src/app/admin/layout.tsx`). The public website lives in
`src/app/(site)` and is unchanged by them. The website's pages are listed in `src/lib/routes.ts`, which feeds the
sitemap and the SEO Engine's page inventory. Articles published from the admin panel appear at `/blog` using the
website's own components. Setup, routes, security model and hosting:
[`docs/ADMIN-AND-SEO-ENGINE.md`](docs/ADMIN-AND-SEO-ENGINE.md). Launch checklist:
[`docs/LAUNCH-CHECKLIST.md`](docs/LAUNCH-CHECKLIST.md). Recovery notes:
[`WEBSITE_RECOVERY_REPORT.md`](WEBSITE_RECOVERY_REPORT.md).

```bash
npm install && npm run db:migrate && npm run dev
npm test            # unit tests
npm run test:e2e    # Playwright + Postgres suites (tests/e2e/run.sh)
```

The website builds and runs without a database: articles and SEO overrides are then simply absent.
