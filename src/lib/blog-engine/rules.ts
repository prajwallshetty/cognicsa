/**
 * Pure rules of the trending-blog engine: categories, sources, settings, scoring, duplicate and safety checks.
 * No I/O and no app imports, so every decision is unit-tested (tests/unit/blog-engine.test.ts).
 */
import { createHash } from "node:crypto";
import * as cheerio from "cheerio";

// ---------------------------------------------------------------- categories

export type BlogCategory = {
  id: string;
  label: string;
  /** Category of the public blog (src/lib/blog/types.ts). */
  publicCategory: string;
  /** Offering page the article points to (src/lib/seo/catalogue.ts). */
  offering: string;
  /** 0–100: how likely a reader of this category is a prospective Academy learner. */
  academy: number;
  /** News search used to find current items. */
  query: string;
};

const c = (id: string, label: string, publicCategory: string, offering: string, academy: number, query: string): BlogCategory => ({ id, label, publicCategory, offering, academy, query });

export const blogCategories: BlogCategory[] = [
  c("ai", "Artificial Intelligence", "artificial-intelligence", "four-week-ai-training", 70, "artificial intelligence announcement for developers"),
  c("generative-ai", "Generative AI", "artificial-intelligence", "ai-finishing-school", 75, "generative AI model release developers"),
  c("ai-agents", "AI Agents", "artificial-intelligence", "ai-finishing-school", 70, "AI agents framework release"),
  c("machine-learning", "Machine Learning", "artificial-intelligence", "four-week-ai-training", 75, "machine learning technique library release"),
  c("computer-vision", "Computer Vision", "artificial-intelligence", "ai-finishing-school", 65, "computer vision applications new model"),
  c("robotics", "Robotics", "industrial-automation", "ai-finishing-school", 50, "robotics engineering announcement"),
  c("iot-embedded", "IoT and Embedded Systems", "embedded-systems", "software-development-training", 55, "embedded systems IoT development board firmware"),
  c("software-engineering", "Software Engineering", "software-engineering", "software-development-training", 60, "software engineering practices developers"),
  c("saas-enterprise", "SaaS and Enterprise Software", "software-engineering", "software-development-training", 25, "enterprise SaaS ERP CRM engineering"),
  c("cloud-devops", "Cloud and DevOps", "software-engineering", "software-development-training", 50, "cloud DevOps release Kubernetes"),
  c("cybersecurity", "Cybersecurity", "software-engineering", "software-development-training", 40, "application security guidance developers"),
  c("digital-transformation", "Digital Transformation", "digital-transformation", "software-development-training", 20, "digital transformation manufacturing software"),
  c("tech-careers", "Technology Careers", "training-and-careers", "ai-finishing-school", 95, "software engineering careers skills students India"),
  c("ai-education", "AI Education and Training", "training-and-careers", "ai-finishing-school", 95, "AI education training for engineering students"),
  c("internships", "Engineering Internships", "training-and-careers", "ai-finishing-school", 95, "engineering internships preparation students India"),
  c("python-fullstack", "Python and Full Stack Development", "training-and-careers", "software-development-training", 90, "Python full stack development release"),
  c("tech-innovation", "Technology Innovation", "innovation", "four-week-ai-training", 35, "technology research breakthrough engineering"),
];
export const categoryById = (id: string) => blogCategories.find((x) => x.id === id);

// ---------------------------------------------------------------- feeds

export type SourceType = "official" | "research" | "government" | "publication" | "web";
export type Feed = { name: string; url: string; type: SourceType; category: string };

const f = (name: string, url: string, type: SourceType, category: string): Feed => ({ name, url, type, category });

/** Public feeds, each confirmed to answer on 10 December 2026. Administrators can switch any of them off. */
export const feeds: Feed[] = [
  f("OpenAI News", "https://openai.com/news/rss.xml", "official", "generative-ai"),
  f("Google AI Blog", "https://blog.google/technology/ai/rss/", "official", "ai"),
  f("Google DeepMind", "https://deepmind.google/blog/rss.xml", "official", "ai"),
  f("Hugging Face", "https://huggingface.co/blog/feed.xml", "official", "machine-learning"),
  f("AWS Machine Learning", "https://aws.amazon.com/blogs/machine-learning/feed/", "official", "ai-agents"),
  f("NVIDIA Developer", "https://developer.nvidia.com/blog/feed", "official", "computer-vision"),
  f("GitHub Blog", "https://github.blog/feed/", "official", "software-engineering"),
  f("Python Insider", "https://blog.python.org/rss.xml", "official", "python-fullstack"),
  f("Node.js", "https://nodejs.org/en/feed/blog.xml", "official", "python-fullstack"),
  f("Next.js", "https://nextjs.org/feed.xml", "official", "python-fullstack"),
  f("React", "https://react.dev/rss.xml", "official", "python-fullstack"),
  f("Kubernetes", "https://kubernetes.io/feed.xml", "official", "cloud-devops"),
  f("Docker", "https://www.docker.com/blog/feed/", "official", "cloud-devops"),
  f("Cloudflare", "https://blog.cloudflare.com/rss/", "official", "cybersecurity"),
  f("Arduino", "https://blog.arduino.cc/feed/", "official", "iot-embedded"),
  f("Raspberry Pi", "https://www.raspberrypi.com/news/feed/", "official", "iot-embedded"),
  f("arXiv cs.AI", "https://rss.arxiv.org/rss/cs.AI", "research", "ai"),
  f("MIT News: AI", "https://news.mit.edu/rss/topic/artificial-intelligence2", "research", "tech-innovation"),
  f("Berkeley AI Research", "https://bair.berkeley.edu/blog/feed.xml", "research", "machine-learning"),
  f("Microsoft Research", "https://www.microsoft.com/en-us/research/feed/", "research", "tech-innovation"),
  f("CISA Advisories", "https://www.cisa.gov/cybersecurity-advisories/all.xml", "government", "cybersecurity"),
  f("IEEE Spectrum: Robotics", "https://spectrum.ieee.org/feeds/topic/robotics.rss", "publication", "robotics"),
  f("InfoQ", "https://www.infoq.com/feed/", "publication", "software-engineering"),
  f("The New Stack", "https://thenewstack.io/feed/", "publication", "cloud-devops"),
  f("Stack Overflow Blog", "https://stackoverflow.blog/feed/", "publication", "tech-careers"),
  f("TechCrunch AI", "https://techcrunch.com/category/artificial-intelligence/feed/", "publication", "ai"),
  f("LearnOpenCV", "https://learnopencv.com/feed/", "publication", "computer-vision"),
];

export type Signal = { name: string; url: string; title: string; publishedAt: string | null; type: SourceType; category: string; summary: string };

const OFFICIAL_HOSTS = /(^|\.)(python\.org|nodejs\.org|nextjs\.org|react\.dev|kubernetes\.io|docker\.com|github\.blog|github\.com|openai\.com|google\.com|blog\.google|deepmind\.google|huggingface\.co|nvidia\.com|amazon\.com|microsoft\.com|arduino\.cc|raspberrypi\.com|mozilla\.org|pytorch\.org|tensorflow\.org|opencv\.org|anthropic\.com|cloudflare\.com|vercel\.com)$/;
const RESEARCH_HOSTS = /(^|\.)(arxiv\.org|acm\.org|ieee\.org|nature\.com|mit\.edu|stanford\.edu|berkeley\.edu|ac\.in|edu)$/;
const GOV_HOSTS = /(^|\.)(gov|gov\.in|nic\.in|europa\.eu)$/;
const PRESS_HOSTS = /(^|\.)(techcrunch\.com|theverge\.com|arstechnica\.com|infoq\.com|thenewstack\.io|zdnet\.com|wired\.com|venturebeat\.com|theregister\.com|stackoverflow\.blog|thehindu\.com|economictimes\.indiatimes\.com)$/;

export const hostOf = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; } };
export function sourceTypeOf(url: string): SourceType {
  const h = hostOf(url);
  return GOV_HOSTS.test(h) ? "government" : RESEARCH_HOSTS.test(h) ? "research" : OFFICIAL_HOSTS.test(h) ? "official" : PRESS_HOSTS.test(h) ? "publication" : "web";
}

/** Only public https pages are stored or shown as references. */
export function safeUrl(url: string): string | null {
  try {
    const u = new URL(url.trim());
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    if (u.username || u.password) return null;
    if (u.hostname === "localhost" || !u.hostname.includes(".") || /^[\d.]+$/.test(u.hostname) || u.hostname.includes(":")) return null;
    u.hash = "";
    for (const k of [...u.searchParams.keys()]) if (/^(utm_|fbclid|gclid)/i.test(k)) u.searchParams.delete(k);
    return u.toString();
  } catch {
    return null;
  }
}

const plain = (html: string) => cheerio.load(`<body>${html}</body>`)("body").text().replace(/\s+/g, " ").trim();

/** RSS 2.0, RSS 1.0 and Atom. Items without a usable title or link are dropped; a missing date stays null. */
export function parseFeed(xml: string, feed: Feed, max = 25): Signal[] {
  const $ = cheerio.load(xml, { xmlMode: true });
  const out: Signal[] = [];
  for (const el of $("item, entry").toArray()) {
    if (out.length >= max) break;
    const kids = $(el).children().toArray();
    const text = (...names: string[]) => { for (const n of names) { const k = kids.find((e) => e.type === "tag" && e.name === n); if (k) { const t = $(k).text().trim(); if (t) return t; } } return ""; };
    const atom = kids.filter((e) => e.type === "tag" && e.name === "link");
    const href = atom.map((e) => $(e)).find((l) => !l.attr("rel") || l.attr("rel") === "alternate")?.attr("href");
    const url = safeUrl(href || text("link", "guid", "id"));
    const title = plain(text("title"));
    if (!url || !title) continue;
    const d = new Date(text("pubDate", "published", "updated", "dc:date"));
    out.push({ name: feed.name, url, title: title.slice(0, 200), publishedAt: Number.isNaN(d.getTime()) ? null : d.toISOString(), type: feed.type, category: feed.category, summary: plain(text("description", "summary", "content:encoded", "content")).slice(0, 600) });
  }
  return out;
}

export const ageDays = (iso: string | null | undefined, now = new Date()) => (iso ? Math.max(0, (now.getTime() - new Date(iso).getTime()) / 86_400_000) : null);

/** A topic is "trending" only on evidence: several independent sites, or a very recent primary source. */
export function trendOf(signals: Pick<Signal, "url" | "publishedAt" | "type">[], now = new Date()): "trending" | "recent" | "evergreen" {
  const fresh = signals.filter((s) => { const a = ageDays(s.publishedAt, now); return a != null && a <= 14; });
  const sites = new Set(fresh.map((s) => hostOf(s.url)));
  if (sites.size >= 2) return "trending";
  return fresh.length ? "recent" : "evergreen";
}

// ---------------------------------------------------------------- evergreen Academy & service topics

export const evergreenTopics: { title: string; category: string; keyword: string; audience: string }[] = [
  { title: "An AI career roadmap for engineering students", category: "tech-careers", keyword: "ai career roadmap", audience: "Engineering students" },
  { title: "Python learning path for beginners who want to build AI projects", category: "python-fullstack", keyword: "python learning path", audience: "Students and early-career developers" },
  { title: "Generative AI project ideas students can actually finish", category: "generative-ai", keyword: "generative ai projects for students", audience: "Engineering students" },
  { title: "Machine learning project ideas and what each one teaches", category: "machine-learning", keyword: "machine learning project ideas", audience: "Engineering students" },
  { title: "Computer vision applications you can prototype with a webcam", category: "computer-vision", keyword: "computer vision applications", audience: "Students and developers" },
  { title: "A practical full stack development roadmap", category: "python-fullstack", keyword: "full stack development roadmap", audience: "Students and career switchers" },
  { title: "How to prepare for a software engineering internship", category: "internships", keyword: "software engineering internship preparation", audience: "Engineering students" },
  { title: "What industry-oriented AI training should include", category: "ai-education", keyword: "industry oriented ai training", audience: "Students, parents and colleges" },
  { title: "When custom software is a better choice than an off-the-shelf ERP or CRM", category: "saas-enterprise", keyword: "custom software vs erp", audience: "Business owners and operations leads" },
  { title: "Where AI automation and agents fit in an existing business process", category: "ai-agents", keyword: "ai automation for business", audience: "Business and technology leads" },
  { title: "Connecting machines to software: an introduction to industrial IoT", category: "iot-embedded", keyword: "industrial iot integration", audience: "Plant and engineering teams" },
  { title: "Planning a digital transformation project in small, testable steps", category: "digital-transformation", keyword: "digital transformation roadmap", audience: "Business leads" },
];

// ---------------------------------------------------------------- settings

export const blogModes = ["research", "draft", "autopublish"] as const;
export type BlogMode = (typeof blogModes)[number];
export const modeLabels: Record<BlogMode, string> = { research: "Research only", draft: "Draft automation", autopublish: "Approved auto-publishing" };

export const scoreKeys = ["recency", "corroboration", "demand", "intent", "services", "academy", "originality", "reliability"] as const;
export type ScoreKey = (typeof scoreKeys)[number];
export const scoreLabels: Record<ScoreKey, string> = {
  recency: "Current relevance (age of newest source)",
  corroboration: "Independent sites covering it",
  demand: "Audience interest (Search Console impressions)",
  intent: "Search intent fit",
  services: "Relevance to Cognicsa services",
  academy: "Academy lead potential",
  originality: "Room for original content",
  reliability: "Source reliability",
};

export type BlogSettings = {
  mode: BlogMode;
  paused: boolean;
  /** Category ids whose approved articles may be published without a second click. */
  autoPublish: string[];
  minScore: number;
  minQuality: number;
  newTopicsPerRun: number;
  searchesPerRun: number;
  researchPerRun: number;
  draftsPerRun: number;
  maxAgeDays: number;
  disabledFeeds: string[];
  weights: Record<ScoreKey, number>;
};

export const defaultBlogSettings: BlogSettings = {
  mode: "draft",
  paused: false,
  autoPublish: [],
  minScore: 55,
  minQuality: 70,
  newTopicsPerRun: 10,
  searchesPerRun: 3,
  researchPerRun: 1,
  draftsPerRun: 1,
  maxAgeDays: 10,
  disabledFeeds: [],
  weights: { recency: 15, corroboration: 15, demand: 10, intent: 10, services: 10, academy: 20, originality: 10, reliability: 10 },
};

const int = (v: unknown, min: number, max: number, d: number) => (Number.isFinite(Number(v)) && v !== "" && v != null ? Math.min(max, Math.max(min, Math.round(Number(v)))) : d);

export function normaliseSettings(raw: unknown): BlogSettings {
  const r = (raw ?? {}) as Partial<BlogSettings>;
  const d = defaultBlogSettings;
  return {
    mode: blogModes.includes(r.mode as BlogMode) ? (r.mode as BlogMode) : d.mode,
    paused: r.paused === true,
    autoPublish: (r.autoPublish ?? []).filter((id) => categoryById(id)),
    minScore: int(r.minScore, 0, 100, d.minScore),
    minQuality: int(r.minQuality, 50, 100, d.minQuality),
    newTopicsPerRun: int(r.newTopicsPerRun, 1, 20, d.newTopicsPerRun),
    searchesPerRun: int(r.searchesPerRun, 0, 8, d.searchesPerRun),
    researchPerRun: int(r.researchPerRun, 0, 5, d.researchPerRun),
    draftsPerRun: int(r.draftsPerRun, 0, 3, d.draftsPerRun),
    maxAgeDays: int(r.maxAgeDays, 1, 60, d.maxAgeDays),
    disabledFeeds: (r.disabledFeeds ?? []).filter((n) => feeds.some((x) => x.name === n)),
    weights: Object.fromEntries(scoreKeys.map((k) => [k, int(r.weights?.[k], 0, 100, d.weights[k])])) as Record<ScoreKey, number>,
  };
}

// ---------------------------------------------------------------- scoring

export type ScoreInput = {
  category: string;
  intent: string | null;
  signals: Pick<Signal, "url" | "publishedAt" | "type">[];
  /** Search Console impressions for matching queries in the last 28 days; null when not connected. */
  impressions: number | null;
  /** 0–1 share of the topic's words found in Cognicsa's own service and programme pages. */
  serviceOverlap: number;
  /** 0–1 similarity to the closest existing article or topic. */
  similarity: number;
};
export type ScorePart = { key: ScoreKey; label: string; value: number | null; weight: number; note: string };

const reliabilityOf: Record<SourceType, number> = { official: 100, government: 100, research: 85, publication: 70, web: 40 };

/**
 * score = Σ(value × weight) / Σ(weight) over the parts that could be measured. A part with no data is left out
 * (shown as "not measured") instead of being guessed.
 */
export function scoreTopic(i: ScoreInput, weights: Record<ScoreKey, number>, now = new Date()): { score: number; parts: ScorePart[] } {
  const ages = i.signals.map((s) => ageDays(s.publishedAt, now)).filter((a): a is number => a != null);
  const newest = ages.length ? Math.min(...ages) : null;
  const sites = new Set(i.signals.map((s) => hostOf(s.url))).size;
  const cat = categoryById(i.category);
  const best = i.signals.length ? Math.max(...i.signals.map((s) => reliabilityOf[s.type])) : null;
  const values: Record<ScoreKey, [number | null, string]> = {
    recency: newest == null ? [null, "No dated source"] : [Math.round(Math.max(0, Math.min(100, 100 - Math.max(0, newest - 2) * (100 / 28)))), `Newest source is ${Math.round(newest)} day(s) old`],
    corroboration: i.signals.length ? [sites >= 4 ? 100 : sites === 3 ? 80 : sites === 2 ? 60 : 30, `${sites} independent site(s)`] : [null, "No sources collected yet"],
    demand: i.impressions == null ? [null, "Search Console data not available"] : [Math.min(100, Math.round(Math.log10(i.impressions + 1) * 40)), `${i.impressions} impressions on matching queries, 28 days`],
    intent: [i.intent === "informational" ? 90 : i.intent === "commercial" ? 75 : i.intent === "transactional" ? 55 : 40, i.intent ? `${i.intent} intent` : "Intent unknown"],
    services: [Math.round(Math.min(1, i.serviceOverlap) * 100), "Overlap with Cognicsa service and programme pages"],
    academy: [cat?.academy ?? 30, `Category weighting for ${cat?.label ?? i.category}`],
    originality: [Math.round((1 - Math.min(1, i.similarity)) * 100), `${Math.round(i.similarity * 100)}% similar to the closest existing item`],
    reliability: best == null ? [null, "No sources collected yet"] : [best, "Best source type available"],
  };
  const parts = scoreKeys.map((key) => ({ key, label: scoreLabels[key], value: values[key][0], weight: weights[key], note: values[key][1] }));
  const used = parts.filter((p) => p.value != null && p.weight > 0);
  const total = used.reduce((a, p) => a + p.weight, 0);
  return { score: total ? Math.round(used.reduce((a, p) => a + p.value! * p.weight, 0) / total) : 0, parts };
}

// ---------------------------------------------------------------- duplicates

/** Jaccard similarity of two canonical keys (space-separated word sets). */
export function similarity(a: string, b: string): number {
  const x = new Set(a.split(" ").filter(Boolean)), y = new Set(b.split(" ").filter(Boolean));
  if (!x.size || !y.size) return 0;
  const both = [...x].filter((w) => y.has(w)).length;
  return both / (x.size + y.size - both);
}

export const DUPLICATE_AT = 0.6;

/** Words too common in technology headlines to show that two texts are about the same thing. */
const GENERIC = new Set(["ai", "model", "new", "build", "using", "guide", "how", "your", "use", "data", "developer", "development", "tool", "introducing", "getting", "started", "practical", "from"]);

/**
 * A source counts as evidence for a topic only if they share at least two distinctive words. This stops a model's
 * loose grouping of unrelated headlines from making a topic look "trending". Both arguments are canonical keys.
 */
export function supportsTopic(topicKey: string, sourceKey: string): boolean {
  const source = new Set(sourceKey.split(" "));
  return topicKey.split(" ").filter((w) => w && !GENERIC.has(w) && source.has(w)).length >= 2;
}

export function closest(key: string, existing: { label: string; key: string }[]): { label: string; value: number } | null {
  let best: { label: string; value: number } | null = null;
  for (const e of existing) {
    const value = similarity(key, e.key);
    if (value > 0 && (!best || value > best.value)) best = { label: e.label, value };
  }
  return best;
}

// ---------------------------------------------------------------- safety

const SENSITIVE: [RegExp, string][] = [
  [/\b(medical|diagnos\w*|clinical|patient|disease|cancer|mental health|drug|treatment|therapy|healthcare)\b/i, "medical or health"],
  [/\b(legal|lawsuit|court|regulat\w*|compliance|gdpr|dpdp|copyright|patent|antitrust)\b/i, "legal or regulatory"],
  [/\b(invest\w*|stock|share price|trading|crypto\w*|valuation|ipo|funding|raises? \$|revenue|acquisition|salary|salaries)\b/i, "financial"],
  [/\b(election|government policy|minister|parliament|president|political|war|military|defence|defense|surveillance|sanction\w*)\b/i, "political or military"],
  [/\b(vulnerabilit\w*|exploit\w*|cve-\d|zero[- ]day|malware|ransomware|breach|hack\w*|attack\w*|phishing)\b/i, "security incident or exploit"],
  [/\b(layoffs?|death|suicide|abuse|violence|deepfake|weapon\w*)\b/i, "high-risk subject"],
];

/** A reason when the text touches a subject that must never be published automatically. */
export function sensitiveReason(text: string): string | null {
  const hits = SENSITIVE.filter(([re]) => re.test(text)).map(([, label]) => label);
  return hits.length ? hits.join(", ") : null;
}

const words = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean);

/** Share of the draft's 8-word runs that appear verbatim in a source, with an example. */
export function copiedPassages(draft: string, sources: string[], n = 8): { ratio: number; example: string | null } {
  const grams = new Set<string>();
  for (const s of sources) { const w = words(s); for (let i = 0; i + n <= w.length; i++) grams.add(w.slice(i, i + n).join(" ")); }
  const w = words(draft);
  let hit = 0, example: string | null = null;
  for (let i = 0; i + n <= w.length; i++) {
    const g = w.slice(i, i + n).join(" ");
    if (grams.has(g)) { hit++; example ??= g; }
  }
  return { ratio: w.length >= n ? hit / (w.length - n + 1) : 0, example };
}

const FIGURE = /(?:[$₹€£]\s?\d[\d,.]*(?:\s?(?:billion|million|crore|lakh|bn|m|k))?|\b\d[\d,.]*\s?(?:%|percent\b|billion\b|million\b|crore\b|lakh\b|x faster\b|times (?:faster|more)\b))/gi;
const digits = (s: string) => s.replace(/[,\s]/g, "").match(/\d+(\.\d+)?/)?.[0] ?? "";

/** Statistics in the draft whose number appears in none of the sources. */
export function unsupportedFigures(draft: string, sources: string[]): string[] {
  const known = new Set(sources.join(" ").replace(/(\d),(\d)/g, "$1$2").match(/\d+(\.\d+)?/g) ?? []);
  return [...new Set((draft.match(FIGURE) ?? []).filter((m) => !known.has(digits(m))).map((m) => m.trim()))].slice(0, 8);
}

/** Quoted sentences (six words or more) that no source contains. */
export function unsupportedQuotes(draft: string, sources: string[]): string[] {
  const all = ` ${words(sources.join(" ")).join(" ")} `;
  return [...draft.matchAll(/[“"]([^“”"\n]{20,300})[”"]/g)].map((m) => m[1]).filter((q) => words(q).length >= 6 && !all.includes(` ${words(q).join(" ")} `)).slice(0, 5);
}

const COMPANY: [RegExp, string][] = [
  [/\b(our|cognicsa'?s?) (students|graduates|alumni|learners|trainees)\b/i, "describes Cognicsa students"],
  [/\b(our|cognicsa'?s?) (clients?|customers?|partners?)\b/i, "refers to Cognicsa clients or partners"],
  [/\b(we|cognicsa) (have|has)? ?(placed|built|delivered|deployed|partnered|helped|trained)\b/i, "claims a Cognicsa achievement"],
  [/\b(we|cognicsa( academy)?) (offers?|provides?|guarantees?) (a )?(certificat\w+|internships?|placements?|jobs?|scholarships?)\b/i, "claims an unconfirmed Cognicsa offering"],
];

export const companyClaims = (text: string) => COMPANY.filter(([re]) => re.test(text)).map(([, label]) => label);

/** Identity of the content an approver saw; any later edit changes it. */
export const contentHash = (a: { title: string; metaTitle?: string | null; description: string; intro: string; sections: unknown; faqs?: unknown }) =>
  createHash("sha256").update(JSON.stringify([a.title, a.metaTitle ?? "", a.description, a.intro, stable(a.sections), stable(a.faqs ?? [])])).digest("hex");

/** Postgres JSONB does not keep key order, so objects are serialised with sorted keys. */
function stable(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(stable);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).sort(([a], [b]) => a.localeCompare(b)).map(([k, x]) => [k, stable(x)]));
  return v;
}

/** Why an approved article may not be published by the scheduler, or null when it may. */
export function autoPublishBlock(a: { status: string; approvedHash: string | null; hash: string; qualityPassed: boolean; sensitive: string | null; scheduledFor: Date | null; category: string | null }, s: BlogSettings, now = new Date()): string | null {
  if (s.paused) return "automation is paused";
  if (a.status !== "APPROVED" || !a.approvedHash) return "not approved";
  if (a.approvedHash !== a.hash) return "edited after approval — approve it again";
  if (!a.qualityPassed) return "failed quality checks";
  if (a.sensitive) return `sensitive subject (${a.sensitive}) — publish by hand`;
  if (a.scheduledFor) return a.scheduledFor <= now ? null : "scheduled for later";
  if (s.mode !== "autopublish") return "auto-publishing is off";
  return a.category && s.autoPublish.includes(a.category) ? null : "auto-publishing is not enabled for this category";
}
