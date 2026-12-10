# COGNICSA — "URL IS UNKNOWN TO GOOGLE": INVESTIGATION REPORT

Date: 2026-12-10 · Checked from this session's network against the live site (requests made with `curl` through the session proxy, after allowing `cognicsa.com` and `www.cognicsa.com`). Raw captures were kept in the session scratchpad.

## Verdict

**Verified root cause: the site answers on `https://www.cognicsa.com/`, while everything the site tells Google says `https://cognicsa.com/`.**

- `https://cognicsa.com/` (and every path under it) returns **HTTP 308 → `https://www.cognicsa.com/…`**. This redirect is **not in the repository** (no `vercel.json`, no redirect in `next.config.ts`); it comes from the hosting platform's domain settings (response headers: `server: cloudflare`, `x-vercel-id`, i.e. Cloudflare in front of Vercel).
- The pages served on `www` declare **`<link rel="canonical" href="https://cognicsa.com/…">`**, `og:url` on the apex, JSON-LD `@id`/`url` on the apex, **every `<loc>` in `sitemap.xml` on the apex**, and `robots.txt` says `Sitemap: https://cognicsa.com/sitemap.xml` and `Host: https://cognicsa.com`.
- Result: the canonical URL redirects to the host that points back at it. Google follows the redirect to `www`, finds a canonical pointing back to the redirecting apex URL, and every sitemap entry is a redirect. A Search Console property for `https://cognicsa.com/` (URL-prefix) never sees a crawlable apex page, a sitemap it can read as its own, or a referring page, which matches "URL is unknown to Google · no referring sitemap · no referring page". (I cannot see your Search Console, so which property type you have is **not verified** — see "Remaining actions".)

I did **not** add an app-level `www → apex` redirect: the platform already redirects apex → www, so adding the reverse in the app would create a redirect loop and take the site down.

## Checks

| # | Check | Actual result | Fix applied | Remaining action |
|---|---|---|---|---|
| 1 | Homepage HTTP 200 | `https://www.cognicsa.com/` → **200** (HTML, SSR; also 200 with a Googlebot user-agent). `https://cognicsa.com/` → **308** to www | none needed for 200 | fix host consistency (below) |
| 2 | sitemap.xml public and valid | `https://www.cognicsa.com/sitemap.xml` → 200, `application/xml`, parses as valid XML, 20 `<loc>` entries. `https://cognicsa.com/sitemap.xml` → 308 to www | none | — |
| 3 | Sitemap has homepage and important pages | Yes: `/`, `/technologies` + 5 service pages, `/academy` + programmes/workshops (8), `/innovations`, `/about`, `/contact`, `/privacy`, `/terms`. `/blog` is deliberately absent (no published articles) | none | — |
| 4 | robots.txt references correct sitemap | `Allow: /`, `Disallow: /admin`, `/api`; `Sitemap: https://cognicsa.com/sitemap.xml` — **correct only if the apex is the real host; today it redirects** | none (the file is right for the intended host) | resolved by item 6 |
| 5 | Accidental noindex / blocking / wrong canonical | No `noindex` on any important page (`robots: index, follow` on /, /about, /contact, /academy, /technologies, /technologies/*, /innovations, /privacy, /terms); no `X-Robots-Tag`; robots.txt does not block Googlebot. **/blog is `noindex, follow` — intentional: the blog has no published articles yet** and the code switches it to index once one exists. **Canonical URLs point at the apex, which redirects to www — this is the defect.** | none in code | resolved by item 6 |
| 6 | www / non-www and HTTP / HTTPS | apex → **308 → https://www.cognicsa.com/** (opposite of the requested target). HSTS header present (`max-age=63072000`). **HTTP (port 80) could not be tested**: this session's proxy only tunnels HTTPS, so plain-HTTP behaviour is unverified | **None possible from the repo.** | **Required — platform setting:** in Vercel → Project → Settings → Domains make `cognicsa.com` the primary domain and set `www.cognicsa.com` to redirect (308) to it. If Cloudflare is configured to redirect hosts, check it does not redirect the other way. Re-check with `curl -I https://cognicsa.com/` (expect 200) and `curl -I https://www.cognicsa.com/` (expect 308 to the apex). Alternative if you prefer `www`: set `NEXT_PUBLIC_SITE_URL=https://www.cognicsa.com` in Vercel and redeploy (canonical, sitemap, robots and schema then all say www) — but that contradicts the https://cognicsa.com target you asked for |
| 7 | Homepage links to important service pages | The homepage HTML links to all five `/technologies/*` pages, `/technologies`, `/academy`, the three `/academy/programmes/*` pages, `/academy/workshops`, `/innovations`, `/about`, `/contact`, `/privacy`, `/terms` | none | — |
| 8 | Googlebot can render the page and content | Server-rendered HTML contains the `<h1>` ("Technology That Moves Business Forward."), navigation links, JSON-LD and meta tags; a request with the Googlebot user-agent gets the same 200 (no bot challenge from Cloudflare/Vercel). A real rendering test needs Search Console "Live test" | none | run URL Inspection → Live test once the host is fixed |
| 9 | Server logs for Googlebot | **Not available to me**: the site is hosted on Vercel behind Cloudflare, logs live in those dashboards, not in this repository | — | In Vercel → Logs (or Cloudflare → Analytics → Traffic) filter user-agent `Googlebot` and path `/` or `/sitemap.xml`; Search Console → Settings → Crawl stats shows the same |
| 10 | Search Console integration and property | The app's Search Console code stores a selected property and refuses to inspect URLs outside it. **I have no access to your production database or Google account, so the connected property, its permission level and any submitted sitemap are NOT verified.** | none | In the admin → Settings → Integrations check which property is selected. Use the property that matches the final host: a **Domain** property (`sc-domain:cognicsa.com`) covers apex and www; a URL-prefix property must be exactly the final host. After fixing item 6, submit `https://cognicsa.com/sitemap.xml` in Search Console → Sitemaps, then request indexing for `/` (URL Inspection). |

## What was changed in the repository

Only this report. No application code was changed: every defect found lives in platform domain settings, and the application's own canonical/sitemap/robots output is already consistent with the requested host (`https://cognicsa.com`). Changing the app to match the current redirect, or adding an app-level redirect, would either contradict your target or create a loop.

## What is not claimed

- Nothing here says the homepage is, or will be, indexed. Google must re-crawl after the host fix; only Search Console (URL Inspection / Indexing report) can confirm it, typically days later.
- Plain-HTTP redirect behaviour, Googlebot crawl history and your Search Console configuration were not verifiable from this environment.

## Not done (separate brief)

The "Google visibility & brand authority upgrade" brief pasted with this request (social profiles in schema/footer, indexing diagnostics module, brand dashboard, service-page work, Poland/Warsaw SEO, social analytics, scheduled jobs) was **not implemented**: this request said to fix only verified problems and not to change the SEO engine, CMS or architecture unnecessarily. Say the word and I will plan and build it as its own piece of work.
