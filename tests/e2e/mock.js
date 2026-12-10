// Local stand-in for OpenAI, Tavily and Google APIs. Used ONLY for integration testing the app's client code.
const http = require("http");
const calls = [];
const para = (n) => `Learners often ask how to approach ${n} step by step. A reliable method is to start with small exercises, read the output carefully, and change one thing at a time so the effect of each change is visible. Keep notes on mistakes, because reviewing them later shows which concepts need more practice and which are already solid.`;
const article = () => ({
  title: "Python for beginners: a practical learning path in Bengaluru",
  metaTitle: "Python for beginners: a practical learning path",
  description: "A step-by-step guide to learning Python for beginners in Bengaluru, covering fundamentals, practice habits, projects and how to choose a course.",
  intro: "Python for beginners is easiest when you build small programs from day one. This guide lays out a practical path from first script to first project.",
  sections: ["Start with the basics", "Practise with small programs", "Learn to read errors", "Build a first project", "Choose the right course"].map((h) => ({ h, body: [para(h), para(h + " in daily practice"), { list: ["Write code every day", "Read other people's code", "Ask for review"] }, para(h + " with real examples"), para(h + " and common mistakes"), para(h + " for long-term growth"), para(h + " when working in a team")] })),
  faqs: [{ q: "How long does it take to learn Python?", a: "It depends on practice time; steady daily practice matters more than total hours." }, { q: "Do I need a maths background?", a: "Not for basic Python; it helps later for data science." }, { q: "Is Python good for AI?", a: "Yes, most machine learning libraries are written for Python." }],
  imagePrompt: "Abstract illustration of code blocks forming a path, no text, no people",
  imageAlt: "Abstract code blocks forming a learning path",
});
function sectionsFrom(body) {
  const out = []; let cur = null;
  for (const blk of body.split(/\n\n+/)) {
    if (blk.startsWith("## ")) { cur = { h: blk.slice(3).trim(), body: [] }; out.push(cur); }
    else if (cur) { if (blk.split("\n").every((l) => l.startsWith("- "))) cur.body.push({ list: blk.split("\n").map((l) => l.slice(2)) }); else if (!blk.startsWith("```")) cur.body.push(blk.replace(/\n/g, " ")); }
  }
  return out;
}
function growth(prompt) {
  if (prompt.includes("Rewrite the SEO title and meta description")) {
    const q = (prompt.match(/Search queries it ranks for: \["([^"]+)"/) || [])[1] || "python course in bengaluru";
    return { title: `${q.replace(/\b\w/g, (c) => c.toUpperCase())} | Cognicsa Academy`.slice(0, 60), description: `Learn ${q} with hands-on projects, mentor feedback and a clear weekly plan at Cognicsa Academy in Bengaluru. See the syllabus and batches.`, rationale: "Puts the searched wording first." };
  }
  if (prompt.includes("Plan ONE useful blog article")) return { topic: "Kubernetes autoscaling explained for beginners", angle: "Practical walk-through with a worked example", category: "artificial-intelligence", courseSlug: "software-development-training" };
  if (prompt.includes("on-page recommendations")) return { recommendations: ["Add a short section answering the top query directly.", "Add a worked example with output."] };
  if (prompt.includes("refreshing an existing article")) {
    const title = (prompt.match(/CURRENT ARTICLE\nTitle: (.*)/) || [])[1] || "Article";
    const intro = (prompt.match(/\nIntro: (.*)/) || [])[1] || "";
    const body = (prompt.match(/Body \(## = heading\):\n([\s\S]*?)\nFAQs:/) || [])[1] || "";
    const sections = sectionsFrom(body);
    let faqs = []; try { faqs = JSON.parse((prompt.match(/\nFAQs: (.*)/) || [])[1] || "[]"); } catch {}
    if (faqs.length < 2) faqs = faqs.concat([{ q: "How long does it take to learn this?", a: "It depends on weekly practice time; steady practice matters more than total hours." }, { q: "Do I need prior experience?", a: "No. Start with the fundamentals and build up through small projects." }]);
    sections.push({ h: "Common questions learners ask", body: [para("this topic"), para("the core ideas"), para("practical projects"), para("revision and review"), para("mentor feedback")] });
    sections.push({ h: "A worked example", body: ["Consider a small script that reads a list of numbers and prints their average. Run it, read the output, then change one value and run it again to see exactly how the result moves.", "This habit of changing one thing at a time makes cause and effect visible and is the quickest way to build reliable intuition."] });
    return { title, metaTitle: title.slice(0, 58), description: "A practical, updated guide with a worked example, clear steps and links to the relevant Cognicsa Academy course for further study.", intro, sections, faqs, changes: ["Added a worked example section", "Added answers to common learner questions", "Kept all existing sections unchanged"] };
  }
  if (prompt.includes("Identify up to 6 topics")) {
    const m = prompt.match(/COMPETITOR PAGES: (\[.*\])/); const pages = m ? JSON.parse(m[1]) : [];
    return { gaps: pages.length ? [{ topic: "agentic ai engineering for working developers", why: "Competitors list a dedicated programme and guide on this.", urls: [pages[0].url] }] : [] };
  }
  return null;
}
function reply(prompt) {
  if (prompt.includes("Reply with exactly this JSON")) return { ok: true };
  if (prompt.includes("Reply with the single word OK")) return "RAW:OK";
  if (prompt.includes("Classify these search keywords")) { const m = prompt.match(/\nKeywords: (\[.*\])/); const ks = m ? JSON.parse(m[1]) : []; return { keywords: ks.map((term) => ({ term, intent: "commercial", cluster: /vtu|internship/.test(term) ? "Internships" : "Test cluster", relevant: true })) }; }
  if (prompt.includes("close these keyword gaps")) return { topics: [{ topic: "Choosing a custom software development partner in Bengaluru", keyword: "custom software development company bengaluru", angle: "A practical checklist for evaluating vendors", category: "artificial-intelligence", courseSlug: "software-development-training", why: "No page covers vendor selection" }, { topic: "Python for beginners: a practical learning path", keyword: "python for beginners", angle: "duplicate of an existing topic", category: "artificial-intelligence", courseSlug: "software-development-training" }] };
  if (prompt.includes("Write a content brief")) return { outline: [{ h: "Why this matters", points: ["context"] }, { h: "How to evaluate options", points: ["criteria"] }, { h: "Common mistakes", points: ["pitfalls"] }], faqs: ["How long does it take?"], schema: ["Article", "FAQPage"], claimsToVerify: ["Typical project timelines vary; verify before stating figures"] };
  if (prompt.includes("executive summary")) return "RAW:This period had stored activity across keywords, content and technical checks. Search Console figures are shown only where data exists.";
  const g = growth(prompt); if (g) return g;
  if (prompt.includes("daily SEO briefing")) return "RAW:Three new opportunities were found today and are waiting for review. Search Console data was fresh. Nothing has been changed on the live site.";
  if (prompt.includes("Suggest up to 40 related search queries")) return { keywords: [["python for beginners", "informational", "Python learning"], ["python course in bengaluru", "commercial", "Python courses"], ["generative ai course bangalore", "commercial", "Generative AI"], ["machine learning vs deep learning", "informational", "ML basics"], ["kubernetes autoscaling tutorial", "informational", "DevOps"]].map(([term, intent, cluster]) => ({ term, intent, cluster })) };
  if (prompt.includes("Classify these keywords")) return { keywords: [] };
  if (prompt.includes("Map each keyword")) return { map: [{ term: "python course in bengaluru", path: "/academy/programmes/software-development-training" }] };
  if (prompt.includes("Plan up to")) return { topics: [{ topic: "Python for beginners: a practical learning path", keyword: "python for beginners", angle: "A realistic weekly plan", category: "artificial-intelligence", courseSlug: "software-development-training" }] };
  if (prompt.includes("Produce a detailed outline")) return { title: "Python for beginners", sections: [{ h: "Basics", points: ["variables"] }], faqs: ["How long?"] };
  if (prompt.includes("Write the full article")) return article();
  if (prompt.includes("Review this article")) return { score: 82, issues: ["Add a worked example with output."] };
  if (prompt.includes("SEO editor")) return { targetKeywords: ["python course bengaluru"], title: "Python Course in Bengaluru | Cognicsa Academy", description: "Learn Python with project-based training in Bengaluru. Practical classes, mentor feedback and portfolio projects from Cognicsa Academy.", headings: ["Add an H2 for prerequisites"], content: ["Add a syllabus table"], internalLinks: [{ anchor: "machine learning", to: "/technologies/artificial-intelligence", reason: "Natural next step" }], images: ["Add descriptive alt text"], structuredData: ["Add FAQPage markup"] };
  if (prompt.includes("content-refresh")) return { items: [] };
  return {};
}
const send = (res, code, body, headers = {}) => { res.writeHead(code, { "Content-Type": "application/json", ...headers }); res.end(typeof body === "string" ? body : JSON.stringify(body)); };
http.createServer((req, res) => {
  let body = ""; req.on("data", (c) => (body += c)); req.on("end", () => {
    const url = new URL(req.url, "http://x"); calls.push(`${req.method} ${url.pathname}`);
    const p = url.pathname;
    if (p === "/hook" && req.method === "POST") { global.__hooks = (global.__hooks || []).concat([body]); return send(res, 200, { ok: true }); }
    if (p === "/__hooks") return send(res, 200, global.__hooks || []);
    if (p === "/anthropic/v1/models") return req.headers["x-api-key"] === "sk-ant-valid-key-1234" ? send(res, 200, { data: [{ id: "claude-test-1" }] }) : send(res, 401, { error: { message: "invalid x-api-key" } });
    if (p === "/gemini/v1beta/models") return req.headers["x-goog-api-key"] === "gem-valid-key-1234" ? send(res, 200, { models: [{ name: "models/gemini-2.5-pro" }, { name: "models/gemini-2.5-flash" }, { name: "models/gemini-2.5-flash-lite" }, { name: "models/gemini-embedding-001" }] }) : send(res, 400, { error: { message: "API key not valid" } });
    if (p.startsWith("/gemini/v1beta/models/") && p.endsWith(":generateContent")) {
      if (req.headers["x-goog-api-key"] !== "gem-valid-key-1234") return send(res, 400, { error: { message: "API key not valid" } });
      if (global.GEMINI_DOWN) return send(res, 503, { error: { message: "The model is overloaded (mock)" } });
      if (global.GEMINI_DAILY) return send(res, 429, { error: { message: "Quota exceeded for metric generativelanguage.googleapis.com/generate_content_free_tier_requests, limit: 0 PerDay (mock)" } });
      const j = JSON.parse(body); const prompt = j.contents[0].parts[0].text; const r = reply(prompt);
      return send(res, 200, { candidates: [{ content: { parts: [{ text: typeof r === "string" && r.startsWith("RAW:") ? r.slice(4) : JSON.stringify(r) }] } }], usageMetadata: { promptTokenCount: 800, candidatesTokenCount: 400 }, _model: p });
    }
    if (p === "/__set") { for (const [k, v] of url.searchParams) global[k] = v === "1"; return send(res, 200, { ok: true }); }
    if (p === "/__calls") return send(res, 200, calls);
    if (p === "/__tavily") return send(res, 200, global.__tavilyBodies || []);
    if (p === "/__reset") { calls.length = 0; global.__tavilyBodies = []; return send(res, 200, { ok: true }); }
    if (p === "/v1/models") return send(res, req.headers.authorization === "Bearer sk-test-valid-key-1234" ? 200 : 401, req.headers.authorization === "Bearer sk-test-valid-key-1234" ? { data: [{ id: "gpt-test-mini" }, { id: "gpt-test-large" }] } : { error: { message: "Incorrect API key provided" } });
    if (p === "/v1/chat/completions") {
      const j = JSON.parse(body); const prompt = j.messages.at(-1).content;
      if (global.GROQ_DOWN) return send(res, 500, { error: { message: "Internal error (mock)" } });
      if (global.GROQ_DAILY) return send(res, 429, { error: { message: "Rate limit reached for model on tokens per day (TPD): Limit 100000, Used 99990. Please try again in 6m30s. (mock)" } });
      if (global.GROQ_ONCE_429) { global.GROQ_ONCE_429 = false; return send(res, 429, { error: { message: "Rate limit reached on tokens per minute (TPM) (mock)" } }, { "Retry-After": "1" }); }
      if (global.GROQ_BADJSON) return send(res, 200, { choices: [{ message: { content: "Sure, here are the keywords you asked for." } }], usage: { prompt_tokens: 50, completion_tokens: 10 } });
      if (global.GROQ_LOW_WINDOW) return send(res, 200, { choices: [{ message: { content: JSON.stringify(reply(prompt)) } }], usage: { prompt_tokens: 50, completion_tokens: 10 } }, { "x-ratelimit-remaining-requests": "0", "x-ratelimit-limit-requests": "1000", "x-ratelimit-remaining-tokens": "5000", "x-ratelimit-limit-tokens": "6000", "x-ratelimit-reset-requests": "2m0s", "x-ratelimit-reset-tokens": "1s" });
      return send(res, 200, { _model: j.model, choices: [{ message: { content: (() => { const r = reply(prompt); return typeof r === "string" && r.startsWith("RAW:") ? r.slice(4) : JSON.stringify(r); })() } }], usage: { prompt_tokens: 1000, completion_tokens: 500 } }, { "x-ratelimit-remaining-requests": "990", "x-ratelimit-limit-requests": "1000", "x-ratelimit-remaining-tokens": "5500", "x-ratelimit-limit-tokens": "6000", "x-ratelimit-reset-requests": "1m26.4s", "x-ratelimit-reset-tokens": "7.66s" });
    }
    if (p === "/usage") return global.TAVILY_NOUSAGE ? send(res, 404, { error: "not found" }) : req.headers.authorization === "Bearer tvly-test-key-12345" ? send(res, 200, { key: { usage: 7, limit: 1000 }, account: { current_plan: "Researcher", plan_usage: 7, plan_limit: 1000 } }) : send(res, 401, { detail: { error: "Unauthorized: invalid API key" } });
    if (p === "/search" && global.TAVILY_LIMIT) return send(res, 432, { detail: { error: "This request exceeds your plan's set usage limit (mock)" } });
    if (p === "/search") { const j = JSON.parse(body || "{}"); global.__tavilyBodies = (global.__tavilyBodies || []).concat([j]); return send(res, 200, { query: j.query, usage: global.TAVILY_NOREPORT ? undefined : { credits: j.search_depth === "advanced" ? 2 : 1 }, results: [{ title: "Python docs tutorial", url: "https://docs.python.org/3/tutorial/", content: "The Python tutorial introduces the language's basic concepts and features." }] }); }
    if (p === "/search-old") return send(res, 200, { results: [{ title: "Python docs tutorial", url: "https://docs.python.org/3/tutorial/", content: "The Python tutorial introduces the language's basic concepts and features." }] });
    if (p === "/google/accounts.google.com/o/oauth2/v2/auth") { const r = url.searchParams.get("redirect_uri"); res.writeHead(302, { Location: `${r}?code=mock-code&state=${url.searchParams.get("state")}` }); return res.end(); }
    if (p === "/google/oauth2.googleapis.com/token" && global.TOKEN_FAIL && /grant_type=refresh_token/.test(body)) return send(res, 400, { error: "invalid_grant", error_description: "Token has been expired or revoked. (mock)" });
    if (p === "/google/oauth2.googleapis.com/token") { const idt = "x." + Buffer.from(JSON.stringify({ email: "owner@example.com" })).toString("base64url") + ".y"; return send(res, 200, { access_token: "at-1", refresh_token: "rt-1", scope: global.READONLY_CONSENT ? "https://www.googleapis.com/auth/webmasters.readonly https://www.googleapis.com/auth/analytics.readonly" : "https://www.googleapis.com/auth/webmasters https://www.googleapis.com/auth/analytics.readonly", id_token: idt }); }
    if (p === "/pagespeedonline/v5/runPagespeed") {
      if (global.PSI_FAIL) return send(res, 429, { error: { message: "Quota exceeded (mock)" } });
      const u = url.searchParams.get("url") || ""; const mob = url.searchParams.get("strategy") === "mobile";
      const crux = (lcp, inp, cls) => ({ metrics: { LARGEST_CONTENTFUL_PAINT_MS: { percentile: lcp, category: lcp < 2500 ? "FAST" : "AVERAGE" }, INTERACTION_TO_NEXT_PAINT: { percentile: inp, category: "FAST" }, CUMULATIVE_LAYOUT_SHIFT_SCORE: { percentile: cls, category: "FAST" }, FIRST_CONTENTFUL_PAINT_MS: { percentile: 1200, category: "FAST" }, EXPERIMENTAL_TIME_TO_FIRST_BYTE: { percentile: 400, category: "FAST" } } });
      const body = { lighthouseResult: { categories: { performance: { score: mob ? 0.81 : 0.95 } }, audits: { "largest-contentful-paint": { numericValue: 2300 }, "first-contentful-paint": { numericValue: 1100 }, "cumulative-layout-shift": { numericValue: 0.02 }, "total-blocking-time": { numericValue: 120 }, "server-response-time": { numericValue: 310 }, "speed-index": { numericValue: 2000 } } } };
      if (/\/contact/.test(u)) { body.loadingExperience = { id: u }; body.originLoadingExperience = {}; }          // no field data at all
      else if (/\/academy$/.test(u)) { body.loadingExperience = { ...crux(3100, 250, 12), origin_fallback: true }; body.originLoadingExperience = crux(3100, 250, 12); } // URL has too little traffic
      else { body.loadingExperience = crux(2100, 150, 4); body.originLoadingExperience = crux(2400, 180, 6); }
      return send(res, 200, body);
    }
    if (p === "/google/searchconsole.googleapis.com/v1/urlInspection/index:inspect") {
      if (global.INSPECT_QUOTA) return send(res, 429, { error: { message: "Quota exceeded (mock)" } });
      const j = JSON.parse(body || "{}"); const bad = /not-indexed/.test(j.inspectionUrl || "");
      if (/\/technologies\/embedded-systems/.test(j.inspectionUrl || "")) return send(res, 200, { inspectionResult: { indexStatusResult: { verdict: "NEUTRAL", coverageState: "URL is unknown to Google", indexingState: "INDEXING_ALLOWED", robotsTxtState: "ALLOWED", pageFetchState: "SUCCESSFUL", userCanonical: j.inspectionUrl } } });
      return send(res, 200, { inspectionResult: { indexStatusResult: bad
        ? { verdict: "NEUTRAL", coverageState: "Discovered - currently not indexed", indexingState: "INDEXING_ALLOWED", robotsTxtState: "ALLOWED", pageFetchState: "SUCCESSFUL", userCanonical: j.inspectionUrl }
        : { verdict: "PASS", coverageState: "Submitted and indexed", indexingState: "INDEXING_ALLOWED", robotsTxtState: "ALLOWED", pageFetchState: "SUCCESSFUL", lastCrawlTime: "2026-12-01T08:30:00Z", crawledAs: "MOBILE", sitemap: ["https://cognicsa.com/sitemap.xml"], referringUrls: ["https://cognicsa.com/"], userCanonical: j.inspectionUrl, googleCanonical: /dup/.test(j.inspectionUrl) ? "https://cognicsa.com/" : j.inspectionUrl },
        mobileUsabilityResult: { verdict: "PASS" } } });
    }
    if (/\/google\/www\.googleapis\.com\/webmasters\/v3\/sites\/[^/]+\/sitemaps/.test(p)) {
      global.__sitemaps = global.__sitemaps || {};
      const m = p.match(/\/sitemaps\/(.+)$/); const feed = m ? decodeURIComponent(m[1]) : null;
      if (req.method === "PUT") { if (global.SITEMAP_NOREAD) { global.__sitemaps[feed] = { path: feed }; } else { global.__sitemaps[feed] = { path: feed, lastSubmitted: new Date().toISOString(), isPending: true, isSitemapsIndex: false, warnings: "0", errors: "0", contents: [{ type: "web", submitted: "16" }] }; } res.writeHead(204); return res.end(); }
      if (feed) return global.__sitemaps[feed] ? send(res, 200, global.__sitemaps[feed]) : send(res, 404, { error: { message: "Sitemap not found (mock)" } });
      return send(res, 200, { sitemap: Object.values(global.__sitemaps) });
    }
    if (p === "/google/www.googleapis.com/webmasters/v3/sites") return send(res, 200, { siteEntry: [{ siteUrl: "sc-domain:cognicsa.com", permissionLevel: "siteOwner" }] });
    if (p === "/google/analyticsadmin.googleapis.com/v1beta/accountSummaries") return send(res, 200, { accountSummaries: [{ propertySummaries: [{ property: "properties/123456", displayName: "Cognicsa" }] }] });
    if (p.endsWith("/searchAnalytics/query")) {
      const j = JSON.parse(body); const d = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
      if (j.dimensions.length === 2) { const key = j.dimensions[1] === "country" ? [["ind", 8, 100], ["usa", 2, 40]] : [["MOBILE", 7, 90], ["DESKTOP", 3, 50]]; return send(res, 200, { rows: [3, 4, 5, 6].flatMap((n) => key.map(([k, c, i]) => ({ keys: [d(n), k], clicks: c, impressions: i, position: 10 }))) }); }
      if (j.dimensions.length === 1) return send(res, 200, { rows: [3, 4, 5, 6].map((n, i) => ({ keys: [d(n)], clicks: 10 + i, impressions: 200 + i * 10, ctr: 0.05, position: 12.5 })) });
      return send(res, 200, { rows: [{ keys: [d(4), "python course in bengaluru", "https://cognicsa.com/academy/programmes/software-development-training"], clicks: 7, impressions: 90, position: 8.2 }, { keys: [d(5), "python for beginners", "https://cognicsa.com/academy/programmes/software-development-training"], clicks: 3, impressions: 60, position: 14.1 }] });
    }
    if (p.endsWith(":runRealtimeReport")) {
      if (global.RT_FAIL) return send(res, 403, { error: { message: "Realtime quota exhausted (mock)" } });
      const rb = JSON.parse(body || "{}"); const dn = (rb.dimensions || []).map((x) => x.name).join(",");
      const row = (dims, ...m) => ({ dimensionValues: dims.map((v) => ({ value: String(v) })), metricValues: m.map((v) => ({ value: String(v) })) });
      if (dn === "") return send(res, 200, { rows: [row([], 7)] });
      if (dn === "unifiedScreenName") return send(res, 200, { rows: [row(["Python Programming Course"], 4, 6), row(["Home"], 3, 3)] });
      if (dn === "deviceCategory") return send(res, 200, { rows: [row(["mobile"], 5), row(["desktop"], 2)] });
      if (dn === "country") return send(res, 200, { rows: [row(["India"], 6), row(["United States"], 1)] });
      if (dn === "eventName,minutesAgo") return send(res, 200, { rows: [row(["page_view", 0], 9), row(["whatsapp_click", 2], 1)] });
      if (dn === "firstUserSource") { if (global.RT_NOSRC) return send(res, 400, { error: { message: "firstUserSource incompatible (mock)" } }); return send(res, 200, { rows: [row(["google"], 4), row(["(direct)"], 3)] }); }
      return send(res, 200, { rows: [] });
    }
    if (p.endsWith(":runReport")) {
      const rb = JSON.parse(body || "{}"); const dims = (rb.dimensions || []).map((x) => x.name); const mets = (rb.metrics || []).map((x) => x.name);
      const rng = (rb.dateRanges || [{}])[0]; const f = JSON.stringify(rb.dimensionFilter || {}); const organicOnly = f.includes("Organic Search");
      const days = Array.from({ length: 10 }, (_, i) => new Date(Date.now() - (i + 1) * 86400000).toISOString().slice(0, 10).replace(/-/g, ""));
      const val = { sessions: 100, totalUsers: 80, keyEvents: 3, screenPageViews: 300, newUsers: 60, engagedSessions: 70, userEngagementDuration: 0, eventCount: 0 };
      const mk = (over) => mets.map((m) => ({ value: String(over[m] ?? val[m] ?? 0) }));
      const D = (d, ...rest) => ({ dimensionValues: [d, ...rest].map((v) => ({ value: v })) });
      if (dims.length === 0) { const n = rng.startDate && rng.startDate.includes("-") ? Math.max(1, Math.round((Date.parse(rng.endDate) - Date.parse(rng.startDate)) / 86400000) + 1) : 28; return send(res, 200, { rows: [{ dimensionValues: [], metricValues: mets.map((m) => ({ value: String({ totalUsers: 70 * n, newUsers: 50 * n, sessions: 100 * n, screenPageViews: 300 * n }[m] ?? 0) })) }] }); }
      if (dims.length === 1 && dims[0] === "date") return send(res, 200, { rows: days.map((d) => ({ ...D(d), metricValues: mk(organicOnly ? { sessions: 40 } : {}) })) });
      const rows = [];
      const spread = (list) => { for (const d of days) for (const [keys, over] of list) rows.push({ ...D(d, ...keys), metricValues: mk(over) }); };
      const std = (s, u, v, e) => ({ sessions: s, totalUsers: u, screenPageViews: v, engagedSessions: e, keyEvents: 1 });
      const d1 = dims[1];
      if (d1 === "pagePath") spread(organicOnly ? [[["/academy/programmes/software-development-training"], { sessions: 12 }], [["/technologies/software-engineering"], { sessions: 4 }]] : [[["/academy/programmes/software-development-training"], { sessions: 25, screenPageViews: 60, totalUsers: 20, engagedSessions: 15, userEngagementDuration: 600 }], [["/technologies/software-engineering"], { sessions: 10, screenPageViews: 20, totalUsers: 8, engagedSessions: 5, userEngagementDuration: 200 }], [["/"], { sessions: 60, screenPageViews: 100, totalUsers: 50, engagedSessions: 40, userEngagementDuration: 1000 }]]);
      else if (d1 === "sessionDefaultChannelGroup") spread([[["Organic Search"], std(40, 30, 120, 28)], [["Direct"], std(30, 25, 90, 20)], [["Referral"], std(10, 8, 30, 6)], [["Organic Social"], std(15, 12, 45, 10)], [["Paid Search"], std(5, 4, 15, 3)]]);
      else if (d1 === "deviceCategory") spread([[["mobile"], std(70, 55, 210, 50)], [["desktop"], std(25, 20, 75, 18)], [["tablet"], std(5, 4, 15, 2)]]);
      else if (d1 === "country") spread([[["India"], std(80, 64, 240, 56)], [["United States"], std(15, 12, 45, 10)], [["United Arab Emirates"], std(5, 4, 15, 4)]]);
      else if (d1 === "city") spread([[["Bengaluru"], std(50, 40, 150, 35)], [["Mumbai"], std(20, 16, 60, 14)], [["(not set)"], std(10, 8, 30, 7)]]);
      else if (d1 === "newVsReturning") spread([[["new"], std(60, 60, 180, 40)], [["returning"], std(40, 30, 120, 30)]]);
      else if (d1 === "sessionCampaignName") spread([[["spring-ai-launch", "instagram", "social"], std(12, 10, 36, 8)], [["(not set)", "google", "organic"], std(40, 30, 120, 28)]]);
      else if (d1 === "sessionSource") spread([[["linkedin.com", "/technologies/software-engineering?utm_source=linkedin"], std(6, 5, 18, 4)], [["l.instagram.com", "/"], std(9, 8, 27, 6)], [["lnkd.in", "/about"], std(3, 3, 9, 2)]]);
      else if (d1 === "eventName") spread([[["whatsapp_click"], { eventCount: 4 }], [["generate_lead"], { eventCount: 2 }]]);
      if (global.GA_BREAKDOWN_FAIL && d1) return send(res, 400, { error: { message: "breakdown denied (mock)" } });
      return send(res, 200, { rows });
    }
    if (p === "/robots.txt") { res.writeHead(200, { "Content-Type": "text/plain" }); return res.end("User-agent: *\nDisallow: /private\nSitemap: http://localhost:3200/sitemap.xml\n"); }
    if (p === "/sitemap.xml") { res.writeHead(200, { "Content-Type": "application/xml" }); return res.end(`<?xml version="1.0"?><urlset>${["/courses/agentic-ai-engineering-course", "/blog/rag-vs-fine-tuning-guide", "/private/secret-page", "/about"].map((x) => `<url><loc>http://localhost:3200${x}</loc></url>`).join("")}</urlset>`); }
    if (/^\/(courses|blog|about)/.test(p)) { res.writeHead(200, { "Content-Type": "text/html" }); return res.end(`<html><head><title>Competitor ${p.slice(1)} programme</title><meta name="description" content="A public description of ${p}."></head><body><h1>Heading ${p}</h1><h2>Module one</h2><p>SECRET-BODY-TEXT-SHOULD-NOT-BE-STORED</p></body></html>`); }
    send(res, 404, { error: { message: `mock: no route ${p}` } });
  });
}).listen(3200, () => console.log("mock on 3200"));
