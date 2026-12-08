# Cognicsa — Autonomous SEO Engine: initial system audit (Phase 1)

Date: 2026-12-08. Written **before** the implementation, from reading the code and running the existing test suites.
Nothing here was verified against live Gemini, Groq or Tavily: this environment holds no provider keys (see "What could not be tested").

## What already existed

| Area | State before this work |
|---|---|
| Job queue + scheduler | **Working.** Postgres queue, `SKIP LOCKED` claim, advisory lock for the concurrency cap, per-type single-runner index, idempotency keys, retries with exponential backoff, stale-job recovery, `/api/cron/tick` secured by `CRON_SECRET`. Runs without the browser open. |
| Autonomy modes | Present (1 manual / 2 hybrid / 3 autonomous) with an environment ceiling. Hybrid is the default. |
| Google Search Console, GA4, URL Inspection, sitemaps, PageSpeed | Implemented earlier; verified against a local stand-in only. |
| Site crawler / technical audit, metadata proposals | Implemented; proposals wait for approval. |
| Keyword table, intent/cluster by model, opportunity score, coverage, cannibalisation | Implemented. |
| Article drafting with sources and quality checks | Implemented; drafts stop at `IN_REVIEW`. |
| Competitor monitoring, SEO Brain (actions + experiments), monthly report (PDF/CSV) | Implemented. |
| Integrations / provider credentials | Encrypted at rest (AES-256-GCM). |

## Defects and gaps found

1. **AI layer was role-based, not task-based.** Three roles (`research`, `writing`, `audit`) each pointed at **one** provider/model. There was no routing by task, no fallback to another provider, and Groq and Gemini could not be used together for what each is good at.
2. **No retry or backoff on provider failures.** The only retry was a JSON re-ask. A 429 or 503 failed the whole job attempt.
3. **Usage was only recorded on success**, and only as tokens. Failures, rate limits, latency, requests, modules and Tavily credits were not recorded. No daily/monthly request budgets, no per-provider budget, no reserve for important work.
4. **No provider state.** A rate-limited or unauthorised provider was called again on the very next job.
5. **Tavily was uncached and used `advanced` depth (2 credits) for every article**, with no credit tracking.
6. **Defect — the 30-minute integration-health job ran a real Tavily search each time** (≈48 credits/day on the key's quota) just to test the key. Fixed by testing through Tavily's usage endpoint, which costs no credits.
7. **Defect — keys supplied through `GROQ_API_KEY` / `GEMINI_API_KEY` showed as "not connected"** in the credential status (only database rows were counted), and `TAVILY_API_KEY` was not supported at all. Their test results and model lists had nowhere to be stored.
8. **Keywords had no lifecycle:** no archive state, no source / research date, no primary-secondary role, no priority, no duplicate detection (only exact-string uniqueness), no way to retire stale suggestions without deleting them.
9. **No agents as such.** The ten responsibilities existed only as scattered workflows with no shared view.
10. **Reports:** monthly only. No daily or weekly report; no executive report; reports could not be viewed in the dashboard.
11. **Jobs had no priority**, and work blocked on provider quota would simply fail and burn retries.
12. **Content checks did not look for unsupported business claims** (free internship, VTU approval, guaranteed placement, hiring partners, certifications) beyond a short list of superlatives.

## Duplicated or redundant code noted

- Two code paths created Tavily requests (`searchSources` and the connection test). Both now go through one module.
- Token-limit checks lived inside `llm()`; they now live in the quota manager (the monthly USD cap is kept in `llm()` because it depends on admin-entered prices).

## What could not be tested in this environment

No Gemini, Groq or Tavily key exists here and live Google credentials are not available, so every provider interaction is tested against a local stand-in (`tests/e2e/mock.js`) that reproduces the providers' documented response shapes, error bodies and headers. **That proves the application's behaviour (routing, retry, fallback, quota, parsing) but not that the live services answer identically.** Run the live tests on **Admin → SEO Engine → AI usage** with real keys to close that gap.
