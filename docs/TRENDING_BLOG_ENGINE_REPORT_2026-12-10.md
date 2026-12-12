# Trending Blog Engine — Implementation Report (10 December 2026)

## Status

Built and tested on a local copy of the application. **Not yet live**: the code is not deployed and the database change has not been applied to the production database.

Publishing mode is **Draft Automation** by default and the daily schedule is **off** until an administrator switches it on.

## What it does

| Step | What happens |
|---|---|
| Discover | Reads 27 public feeds and runs a few Tavily news searches. Groq groups headlines into topics. A source counts as evidence only if it shares distinctive words with the topic. |
| Deduplicate | Compares each topic with earlier topics and articles. Duplicates are kept and can be restored. |
| Score | 0–100 from eight weighted parts, shown per topic. A part with no data is marked "not measured" and left out. Weights are editable. |
| Research | Collects up to 8 sources with title, URL and date. Gemini separates cited facts from opinions and lists conflicts and items needing review. |
| Draft | Groq outlines; Gemini writes and then checks the draft against the sources. Groq takes over if Gemini is unavailable. |
| Quality gate | Rule checks decide. A model's opinion cannot approve anything. |
| Approve and publish | In the existing article editor. Approval is tied to the exact text: any later edit blocks scheduled publishing until it is approved again. |

"Trending" means two or more independent sites within 14 days. Topics without that are labelled "recent" or "evergreen". No search volumes or growth figures are produced.

## Where to find it

**Admin → Trending blog** (`/admin/seo/trending`): counts, topics, drafts, schedule, manual runs, job history, provider usage, weekly report and settings. Preview, edit, regenerate one section, schedule, publish and reject are on each article's existing editor page.

## Modules

- `src/lib/blog-engine/rules.ts` — categories (17), feeds, scoring, duplicate and safety rules.
- `src/lib/blog-engine/engine.ts` — discovery, research, drafting, quality gate, publishing, weekly report.
- `src/app/admin/(panel)/seo/trending/` — admin page.
- Reused: AI orchestrator and quota manager, Tavily client, job queue and scheduler, article workflow, internal link suggestions, sitemap and `BlogPosting` markup.
- Database (additive): one new table, `BlogTopic`; new `Article` columns for tags, schedule, approval fingerprint, image and image credit.
- Public blog: articles now list their sources, and show an image with credit when one is set.

## Rules the system enforces

- Nothing is published without a person approving it.
- Sensitive subjects (medical, legal, financial, political, security incidents) are never selected, drafted or published automatically.
- A draft is held if it copies source wording, states a figure or quotation not found in the sources, makes a claim about Cognicsa, has fewer than two independent sources, duplicates an article, or promises outcomes.
- The call to action is fixed wording, not written by a model.
- Images must be hosted on the Cognicsa site and carry a credit.

## Test results

| Area | Result |
|---|---|
| Unit tests | 49 of 49 pass. Type check and production build pass. |
| Discovery (two live runs) | 27/27 feeds and 3/3 searches each time; 13 then 12 new topics. |
| Duplicate detection | Unit-tested. The live runs found no duplicates, so it has not been seen firing on real data. |
| Groq, Gemini, Tavily | Real calls succeeded. |
| Fallback | With Gemini deliberately unreachable, Groq completed research and writing after three retries. |
| Failure handling | A Groq output-limit error failed the job with a visible reason; fixed, and the rerun succeeded. A Groq rate limit was retried successfully. |
| Admin actions | Approve, reject, restore, add topic, pause, resume, schedule on/off, manual run, settings, section regeneration, approve-and-schedule. |
| Scheduled publishing | Edited-after-approval article was refused; a due article was published. |
| Public page | Page, canonical link, `BlogPosting` and FAQ markup, source list, sitemap and blog index confirmed. |
| Not tested | Search Console notification (not connected); automatic publishing by category (unit-tested only); waiting out an exhausted daily quota; the schedule driven by a real cron. |

## Sources actually used

**Feeds (27):** OpenAI, Google AI, Google DeepMind, Hugging Face, AWS Machine Learning, NVIDIA Developer, GitHub, Python Insider, Node.js, Next.js, React, Kubernetes, Docker, Cloudflare, Arduino, Raspberry Pi, arXiv cs.AI, MIT News, Berkeley AI Research, Microsoft Research, CISA, IEEE Spectrum Robotics, InfoQ, The New Stack, Stack Overflow Blog, TechCrunch AI, LearnOpenCV.

Google Trends is not used: no permitted integration is configured.

## Provider usage during testing

| Provider | Successful | Failed | Tokens / credits |
|---|---|---|---|
| Groq | 7 | 1 error, 1 rate limit | 25,858 tokens |
| Gemini | 5 | 6 (the deliberate outage) | 11,031 tokens |
| Tavily | 7 (plus 3 from cache) | 0 | 7 credits |

Expected daily use at default settings is about 4–5 Tavily credits and 5 AI requests. The app's internal caps (not the providers' limits) are 25 Tavily credits a day and 500 a month.

## Articles generated in testing

These were created in a throwaway database, which has been deleted. **No article exists in production.**

| Article | Quality | Outcome |
|---|---|---|
| Your AI Career Roadmap: From Fundamentals to Advanced Roles | 91, then 87 after regenerating a section | Approved, scheduled and published locally |
| Getting Started with the Latest Node.js LTS | 91 | Held: meta description too long (since fixed) and the word "guarantee" |

## Search performance

No data. Search Console is not connected in production (no stored rows), and no enquiries have been recorded from blog pages.

## Before it can run in production

1. Apply the migration `20261212090000_trending_blog` to the production database, **then** deploy. Deploying first would break the article screens.
2. Set up a scheduler that calls `/api/cron/tick` with `Authorization: Bearer <CRON_SECRET>` every 15–30 minutes. Production has none: existing jobs have only run when started by hand.
3. Confirm Groq, Gemini and Tavily keys in Vercel or under Integrations.
4. Set `NEXT_PUBLIC_SITE_URL` to the real public domain; it sets canonical and sitemap addresses and defaults to `https://cognicsa.com`.
5. In Admin → Trending blog, switch the daily schedule on.
6. Optional: connect Search Console for demand scoring, indexing notification and performance reporting.

Switching on the cron also starts the other automations that are already enabled in the admin panel (25 at the time of writing).

## Known limitations

- **Source quality for evergreen topics is weak.** The career-roadmap article's sources were all minor websites. The gate now flags this, but it does not block it: check such drafts against official documentation.
- Drafts are short (about 3 minutes' reading) and need an editor's pass.
- The fact check is a model comparing the draft with source excerpts. It is not independent verification.
- Copy detection compares only with the retrieved excerpts, not the whole web.
- Topic grouping is done by a model; the shared-word rule reduces but does not remove loose groupings.
- No image generation is configured. The engine writes an image prompt and alt text; images are added by hand.
- Refresh recommendations for published articles come from the existing content refresh scan.
- On Vercel each run is limited to 300 seconds, so the engine researches and drafts a small number of topics per run.
- Only published articles appear in the sitemap. An unknown blog address can return status 200 with a "not found" page on its first visit (existing behaviour, marked `noindex`).
