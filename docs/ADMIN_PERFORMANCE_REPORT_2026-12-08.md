# COGNICSA — ADMIN PANEL PERFORMANCE OPTIMISATION: REPORT

Date: 2026-12-08 · Branch `claude/zen-lovelace-bqkekl`
Raw data: `tests/perf/results-before.json` (2026-12-08T15:28Z) and `tests/perf/results-after.json` (2026-12-08T15:42Z).
Re-run: `PERF_LABEL=after tests/perf/run.sh`.

## 0. How this was measured (and its limits)

- **Environment**: a 4-CPU container, Node 22, production build (`next build` + `next start`), Postgres 16 on the same host, so network latency is about 0. These numbers isolate server and rendering cost. A real deployment adds network and database round-trips.
- **Data**: a disposable database `cognicsa_perf` (never production data), seeded by `tests/perf/seed.sql`: 30,000 keywords, 255,500 Search Console rows, 25,000 jobs, 60,000 AI-usage rows, 60,000 audit-log rows, 600 articles, 20,000 audit issues, 3,000 content plans, 4,000 link suggestions, 300 reports.
- **Harness**: Playwright logs in with the real passkey flow, fetches 18 admin pages with an authenticated session (cold = first request after server start, median and p95 over repeated requests), loads 7 pages in Chromium (FCP/LCP/load), clicks through the sidebar for client navigation times, runs a CRUD action, reads `pg_stat_user_tables` and runs `EXPLAIN ANALYZE` on 14 representative queries.
- **Sample sizes are small** (repeated fetches per page, one run per label). Differences under about 30% or under about 50 ms are within run-to-run noise. Single "cold" samples are especially noisy: "SEO overview" and "Analytics" show one-off cold values of 695 ms / 679 ms in the final run (first request after process start) while their medians are 75 ms / 32 ms.
- **Not measured**: no real provider (Groq/Gemini/Tavily) calls were made, so AI latency is not part of these numbers. Core Web Vitals come from one headless Chromium on localhost: a lab measurement, not field data. INP and CLS were not collected in the harness (only in the new live beacon, section 11).

## 1. Original measurements (before)

| Page | Cold ms | Median ms | p95 ms | HTML KB |
|---|---|---|---|---|
| Keywords | 2,994 | **3,274** | 3,613 | **2,184** |
| Keywords: search (`?q=python+course&status=NEW`) | 3,290 | **2,883** | 3,361 | 2,184 (filter not supported: search ignored) |
| Overview (dashboard) | 91 | 213 | 777 | 82 |
| SEO overview | 259 | 261 | 325 | 96 |
| Growth | 230 | 253 | 391 | 105 |
| Agents | 155 | 182 | 240 | 132 |
| AI usage | 164 | 160 | 167 | 167 |
| Internal links | 84 | 99 | 116 | **982** |
| Technical audit | 89 | 88 | 123 | **918** |
| Content / Reports / Analytics / Activity / Settings / Users / Search Console / Integration audit / Automation | 25–96 | 20–63 | 26–79 | 56–313 |

Browser (Chromium), before: Keywords **LCP 4,016 ms**, load 3,968 ms, 462 table rows, 16,839 DOM nodes. Every other measured page: LCP 360–596 ms.
Client navigation (sidebar click → content): Keywords **3,092 ms**, SEO overview 545 ms, Site audit 271 ms, Reports 245 ms, Automation 228 ms, Dashboard 120 ms.
CRUD: "Save seeds" (add keywords, click → settled) **7,338 ms**.
Login: 398 ms. Client JS: 1,183 KB over 32 chunks (largest 223 KB).
Database: every measured query was fast in isolation (largest `EXPLAIN ANALYZE` execution: 20.6 ms for an ILIKE search across 30,000 keywords). Sequential scans over the run: Keyword 137 scans / 4.11 M rows read, AiUsage 32 / 1.92 M, Job 40 / 1.0 M.

## 2. Bottlenecks (measured causes)

1. **Keywords page** (3 s, 2.2 MB). The page loaded 300 keywords with no pagination or search, and on every render also ran the whole-catalogue analysis: content coverage (500 keywords × every page), cannibalisation (O(pages²) with titles re-tokenised per pair) and overlap detection. The database was not the problem (14 ms for the list); the cost was application CPU. Profiling the pieces showed the coverage routine rebuilt a `Set` from each page's full body text for every keyword (~330,000 large set builds).
2. **Every write re-rendered that page**, so adding a keyword cost 7.3 s even though the action itself runs in about 60 ms.
3. **Heavy list responses**: audit (500 issues, 918 KB), internal links (200+100 rows, 982 KB).
4. **`usageThisMonth()`** loaded every AI-usage row of the month (60,000 rows here) before **every** AI call to sum them in JavaScript.
5. **Session lookup repeated** by the layout and each page in one request.
6. **Search was unsupported**: the keyword filter query parameters were ignored, so "search" returned the full page.
7. **A page view could trigger a live crawl** of the site (the shared page inventory). It is cached for hours, but the first view paid for it. This conflicts with "no crawl on page visit".

## 3. Fixes

| # | Fix | Where |
|---|---|---|
| 1 | Keywords page: server-side search (`q`), status/category/verify filters, pagination (50/page, total count), Search Console lookup only for the visible rows | `seo/keywords/page.tsx`, `lib/seo/keywords.ts` (`keywordPerformanceFor`) |
| 2 | Heavy analysis moved off the render path: streamed in via `<Suspense>` with a skeleton, cached 10 min (stale value served up to 50 more minutes while refreshed in the background), shows a "computed at" timestamp | `seo/keywords/analysis.tsx`, `lib/cache.ts` |
| 3 | Analysis algorithms: page token sets built once; titles tokenised once; only same-type pages compared; shared inventory | `lib/seo/keywords.ts`, `lib/seo/inventory.ts` |
| 4 | No live crawl from a page view: `inventory({ live: false })` for the admin analysis (background jobs still crawl) | `lib/seo/inventory.ts` |
| 5 | Debounced search box (300 ms) with pending indicator; route-level `loading.tsx` skeleton | `keywords/search-box.tsx`, `keywords/loading.tsx` |
| 6 | Routine edits no longer force the analysis to recompute (bulk operations do, softly: stale served while refreshing) | `keywords/actions.ts`, `lib/cache.ts` |
| 7 | Audit: first 100 issues, most severe first, per-severity paging; links: newest 50 pending / 50 live with true totals | `seo/audit/page.tsx`, `seo/links/page.tsx` |
| 8 | `usageThisMonth()` is two aggregate queries | `lib/integrations/ai/run.ts` |
| 9 | `currentUser()` memoised per request with React `cache()` (never across requests, so a revoked session is seen on the next request) | `lib/auth/session.ts` |
| 10 | Bounded connection pool (`DB_POOL_MAX`, default 10, idle timeout 30 s) | `lib/prisma.ts` |

Not changed on purpose: authentication, permissions, the Prisma schema's existing tables, the public site and every provider integration.

## 4. Database optimisations

- **Queries**: aggregate instead of row-loading (item 8); count queries for totals; `select`-narrow Search Console lookup (`query IN (visible terms)`, uses the existing `query` index); no N+1 introduced.
- **Indexes: none added to existing tables.** `EXPLAIN ANALYZE` showed every representative query at ≤ 21 ms on this data, including the sequential-scan ones (keyword list 14.5 ms, keyword search 20.6 ms, jobs 10.5 ms). The brief says to add indexes only where query patterns justify them, and the measurements do not justify one yet. At several hundred thousand keywords the ILIKE search would justify a trigram index (`pg_trgm`); that is a recommendation, not done.
- **Schema change (additive only)**: new table `PerfMetric` (migration `20261210090000_perf_metrics`) with a unique `(bucket, kind, name)` and an index on `(kind, bucket)`. No reset, delete or destructive migration.
- **Pool**: capped, see item 10. Connection exhaustion was not observed in the harness; the cap is protective.
- **Long transactions / missing pagination**: none found besides the lists fixed above.

## 5. Frontend optimisations

Done: pagination and server-side filtering; debounced search; skeleton/loading states for Keywords and the streamed analysis; smaller HTML (Keywords 2,184 → 599 KB, audit 918 → 514 KB, links 982 → 346 KB); far fewer DOM nodes on Keywords (16,839 → 4,312); client navigation to Keywords 3,092 → 376 ms; a lightweight client beacon (`perf-beacon.tsx`) reporting page load and Web Vitals.
**Not done** (honest): no bundle reduction (client JS 1,183 KB → 1,187 KB, unchanged; the largest chunk is 223 KB), no list virtualisation (pagination bounds rows instead), no lazy-loading of chart libraries (Analytics already has a skeleton and measured LCP of about 400 ms, so there was no measured need), no unused-package audit, no image/font changes, no optimistic updates, and no `loading.tsx` for pages other than Keywords and Analytics. These are listed in section 10.

## 6. Backend optimisations

Parallelised queries (already the case on the overview pages; kept), per-request session memo, aggregate usage query, bounded pool, request de-duplication of concurrent identical computations in the cache (in-flight sharing), and query timing instrumentation. AI work is not on any page render path: pages read stored data; AI and crawl run via the job queue.
**Caveat**: the manual "Discover / Plan / Maintain / Opportunities / Strategy" buttons call `runNow()`, which executes the job inside the server action and waits for it, so that one request is held while a provider works (it is not queued). Pages and other navigation are not blocked, but the brief's "never block a dashboard request while a provider is processing" is only fully met for page loads, not for those buttons (section 10).

## 7. Caching

`src/lib/cache.ts`: an in-process memo with TTL, stale-while-revalidate, tag invalidation (hard or soft), in-flight de-duplication and hit/miss counters shown on the Admin performance page. Used for the keyword analysis. No Redis is configured in this project, so the existing in-process option was used; it is per server instance and each entry expires, so multiple instances can lag by at most TTL + stale window (up to 60 min for the keyword analysis, labelled with its computed-at time). It is never used for sessions, permissions or other user-specific data. Existing caches (`"use cache"` for the page inventory and published posts, the AI response cache, the Tavily cache) are unchanged.

## 8. Background processing

The existing queue (Postgres `SKIP LOCKED`, advisory concurrency cap, per-type single runner, dedupe keys, priorities, exponential backoff, quota deferral) was kept and not modified in this work. The page-view crawl was removed (item 4). Job run times and queue size are now shown live on the Admin performance page.

## 9. Before / after (same harness, same data)

| Measure | Before | After |
|---|---|---|
| Keywords page, median server time | 3,274 ms | **81 ms** |
| Keywords page, cold (first request) | 2,994 ms | **387 ms** |
| Keywords search/filter, median | 2,883 ms (not functional) | **102 ms** (functional) |
| Keywords LCP (Chromium) | 4,016 ms | **488 ms** |
| Keywords HTML | 2,184 KB | **599 KB** |
| Keywords DOM nodes | 16,839 | **4,312** |
| Keywords client navigation | 3,092 ms | **376 ms** |
| Add keywords (click → settled) | 7,338 ms | **2,016 ms** (server action ≈ 64 ms) |
| Dashboard (Overview) median | 213 ms | 63 ms (noisy) |
| Growth median | 253 ms | 64 ms |
| Technical audit HTML | 918 KB | 514 KB |
| Internal links HTML | 982 KB | 346 KB |
| SEO overview median / client nav | 261 ms / 545 ms | 75 ms / 138 ms |
| Login | 398 ms | 332 ms (within noise) |
| Client JS | 1,183 KB | 1,187 KB (unchanged) |

All other pages are within noise of the baseline (20–200 ms medians); several are lower, which is attributable to the per-request session memo plus run-to-run variance, and I did not attribute individual gains to it.

### Acceptance targets

| Target | Result | Status |
|---|---|---|
| Cached dashboard API < 500 ms | Overview 63 ms, SEO overview 75 ms, Growth 64 ms (median) | **Met** |
| CRUD < 500 ms | Server action ≈ 64 ms (recorded by the new metrics), but the browser-observed add-keywords round trip (click → network idle, includes the page refresh) is **2,016 ms** | **Superseded — see the 2026-12-08 follow-up below: confirmation now appears in 158–216 ms.** |
| Search / filter < 500 ms | 102 ms median | **Met** |
| Initial content within 2 s | LCP 360–504 ms on all measured pages (Keywords 488 ms) | **Met** |
| No AI operation blocking the UI | Page loads never wait on AI; the manual "run now" buttons hold their own request | **Superseded — see the follow-up below: AI-backed buttons now enqueue and return in ≈ 270 ms.** |

## 10. Remaining bottlenecks

1. Add/edit keyword round trip ≈ 2 s end to end (server action itself ≈ 64 ms). The re-render of a 50-row table with a form per row, plus the Suspense analysis, dominates. Next step: optimistic row insertion, one shared form per table instead of per row.
2. Cold first request of the keyword analysis (about 390 ms with the stored-content inventory; not measured with a live crawl, which is deliberately never done from a page view). The first request after a restart pays it; background refresh then hides it.
3. Manual "run now" buttons execute provider work inside the request. Convert them to "enqueue and show progress".
4. Client JS 1.18 MB total is unchanged; no chart/editor lazy-loading, no unused-package audit.
5. AI usage (≈ 140–200 ms) and Agents (≈ 160–180 ms) are the slowest remaining pages; both run several aggregate queries over 60,000 rows. Fine now, worth caching if the AiUsage table reaches the millions.
6. Real-network latency, production-scale concurrency, and provider latency are unmeasured here.

## 11. Production deployment recommendations

- Run `prisma migrate deploy` (adds only `PerfMetric`), set `DB_POOL_MAX` to fit the database's connection limit divided by instances, and keep the background tick (`/api/cron/tick`) on a schedule so the queue and keyword maintenance stay independent of the UI.
- Open **Admin → Admin performance** after a day of real use. It shows (24 h, from real sessions): database query average/slowest/failed per `Model.operation`, server-action times, page load and Web Vitals (LCP, FCP, INP, TTFB, CLS×1000) from admin browsers, job run times and queue size, cache hit rate, failed AI requests and client bundle size. It stores averages and maxima only, no percentiles.
- If you run more than one app instance, add a shared cache (Redis) behind `lib/cache.ts` before relying on cache-hit rates; the current one is per instance.
- Add a `pg_trgm` index on `Keyword.term` once the keyword table passes about 100,000 rows; compare with `EXPLAIN ANALYZE` first.
- Treat the numbers above as lab figures from one container, and re-run `tests/perf/run.sh` against a production-like database before and after any further change.

## Regression testing

Run on 2026-12-08 against a freshly created and migrated `cognicsa_e2e` database (this also confirms the whole migration chain, including the merged `keyword_research_fields` and `ai_orchestrator` migrations and the new `PerfMetric` table, applies cleanly from empty):

| Suite | Result |
|---|---|
| e2e | 45/45 passed, no browser console errors |
| google | 59/59 passed |
| ai | 77/77 passed |
| growth | 89/89 passed |
| analytics | 88 PASS, 0 FAIL (the suite prints no summary line) |
| admin | 0 FAIL (the suite prints no summary line) |
| unit | 24/24 passed |

Issues found and fixed during regression:
- The first e2e run showed a 401 console error from the new performance beacon firing after sign-out; the endpoint now answers 204 for a signed-out browser and records nothing.
- Two `ai` assertions depended on the keyword page listing up to 300 rows; they now find a specific keyword through the new server-side search. This is a test change, not a behaviour change.
- `tests/e2e/run.sh` truncates tables before migrating, so it cannot start on a brand-new empty database; run `npx prisma migrate deploy` once first (not changed here).

## 11. Follow-up (same day): CRUD confirmation and AI-blocking items

Measured with the same harness (`PERF_LABEL=after2`, `tests/perf/results-after2.json`; seeded database, production build, local machine — not a production host).

| Item | Result |
|---|---|
| Add keywords, click → confirmation message | **158 ms** (target < 500 ms — **met**) |
| Change keyword status, click → confirmation | **216 ms** (**met**) |
| Add keywords, click → table refreshed and network idle | 1,200 ms (was 2,016 ms); the refreshed list is fetched after the confirmation is shown |
| "Discover related keywords" button, click → response | **270 ms** (previously held the request for the whole provider run) |

What changed: routine keyword edits no longer re-render the whole page on the server; the form confirms immediately and the client refreshes the list (`ActionForm refreshOnSuccess`). Discovery, planning, maintenance, opportunity scoring, page mapping and link suggestions now go through `queueNow`: the job is enqueued, the request returns, and the job runs after the response (`after()`), with one active job per type and results on the Agents page. Status: **VERIFIED WORKING** by the e2e, growth and ai suites (all pass) and the perf harness. Limits: the table refresh still takes about 1.2 s; bulk operations still invalidate the keyword analysis (softly, stale-while-revalidate).
