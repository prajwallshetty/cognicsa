/** Pure, deterministic keyword rules (no I/O): cheap to run, free of API quota, and unit-tested. */

const STOP = new Set(["a", "an", "the", "in", "for", "of", "to", "and", "or", "with", "on", "at", "near", "me", "best", "top", "online", "is", "are", "how", "what", "do", "i", "my", "your", "can", "free"]);
const SYN: Record<string, string> = { bangalore: "bengaluru", banglore: "bengaluru", blr: "bengaluru", ai: "ai", "a.i": "ai", app: "application", apps: "application", applications: "application", programme: "program", programmes: "program", programs: "program", course: "course", courses: "course", training: "training", trainings: "training", company: "company", companies: "company", firm: "company", firms: "company", agency: "company", agencies: "company", developers: "development", developer: "development", dev: "development" };

export const normTerm = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}\s\-+.#]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 200);

const stem = (w: string) => (SYN[w] ?? (w.length > 4 && w.endsWith("ies") ? `${w.slice(0, -3)}y` : w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w));

/** Order- and plural-insensitive identity: "Bangalore AI courses" and "ai course bengaluru" share a key. */
export function canonKey(term: string): string {
  const toks = normTerm(term).split(" ").map((w) => stem(w.replace(/^[-.]+|[-.]+$/g, ""))).filter((w) => w && !STOP.has(w));
  return [...new Set(toks)].sort().join(" ");
}

export type DupRow = { id: string; term: string; status: string; isSeed: boolean; score: number | null; createdAt: Date };

/** Groups rows sharing a canonical key and picks one survivor per group (targeted > seed > higher score > oldest). Returns duplicate id → survivor id. */
export function findDuplicates(rows: DupRow[]): Map<string, string> {
  const groups = new Map<string, DupRow[]>();
  for (const r of rows) {
    const k = canonKey(r.term);
    if (k) groups.set(k, [...(groups.get(k) ?? []), r]);
  }
  const out = new Map<string, string>();
  const rank = (r: DupRow) => (r.status === "TARGETED" ? 4 : 0) + (r.isSeed ? 2 : 0);
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    const sorted = [...g].sort((a, b) => rank(b) - rank(a) || (b.score ?? -1) - (a.score ?? -1) || a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id));
    for (const d of sorted.slice(1)) out.set(d.id, sorted[0].id);
  }
  return out;
}

export type Intent = "informational" | "commercial" | "transactional" | "navigational";

/** Cheap first pass so the model only sees genuinely ambiguous terms. Returns null when unsure. */
export function heuristicIntent(term: string): Intent | null {
  const t = normTerm(term);
  if (/\b(cognicsa|login|sign in)\b/.test(t)) return "navigational";
  if (/\b(how to|what is|what are|why|guide|tutorial|examples?|vs|versus|difference|meaning|explained|roadmap|syllabus|learn)\b/.test(t)) return "informational";
  if (/\b(price|pricing|cost|quote|hire|enroll|enrol|apply|register|book|buy|fees?|admission|demo|contact)\b/.test(t)) return "transactional";
  if (/\b(company|companies|services?|agency|firm|consulting|consultant|solutions?|provider|vendor|developers?|near me|course|courses|training|internship|certification|institute|workshop)\b/.test(t)) return "commercial";
  return null;
}

/** Vocabulary of Cognicsa's actual business. A keyword with no overlap is off-topic. */
const VOCAB = ["software", "web", "website", "mobile", "app", "application", "erp", "crm", "ai", "artificial", "intelligence", "machine", "learning", "ml", "generative", "genai", "llm", "chatbot", "agent", "automation", "digital", "transformation", "saas", "consulting", "technology", "training", "internship", "industrial", "engineering", "student", "vtu", "iot", "embedded", "python", "development", "developer", "data", "cloud", "devops", "course", "workshop", "bengaluru", "bangalore", "india", "cognicsa", "academy", "programming", "product", "custom", "enterprise", "api", "deep", "neural", "analytics"];

export function relevance(term: string): number {
  const toks = normTerm(term).split(" ").filter((w) => w && !STOP.has(w));
  if (!toks.length) return 0;
  const hit = toks.filter((w) => VOCAB.includes(w) || VOCAB.some((v) => v.length > 4 && w.startsWith(v))).length;
  return hit / toks.length;
}

/** Terms about free / VTU internships can be targeted for search demand, but the site may not make claims it cannot back up. */
export const claimSensitive = (term: string) => /\b(free|vtu|stipend|placement|certificate|guarantee|job assurance|affiliat\w*|approved|recognis\w*|recogniz\w*)\b/i.test(term);

const CLAIMS: { re: RegExp; label: string }[] = [
  { re: /\bfree\s+(vtu\s+)?internship/i, label: "offers a free internship" },
  { re: /\bvtu[\s-]*(approved|affiliated|recognised|recognized|accredited|certified)/i, label: "VTU approval / affiliation" },
  { re: /\b(affiliated|approved|accredited|recognised|recognized)\s+(by|with)\s+(vtu|aicte|ugc|nasscom|anna university)/i, label: "university / regulator affiliation" },
  { re: /\b(guaranteed|100\s*%)\s+(placement|job|certificate|internship|selection)/i, label: "guaranteed placement / certificate" },
  { re: /\b(hiring|placement)\s+partners?\b/i, label: "hiring partnerships" },
  { re: /\b(iso|nsdc|msme|startup india)[\s-]*(\d+[:\s]*\d*\s*)?(certified|registered|recognised|approved)/i, label: "certification / registration" },
  { re: /\bour (clients|customers|students) (include|such as)\b/i, label: "named clients / students" },
  { re: /\b(case study|testimonial)\b[^.]{0,40}\b\d+\s*%/i, label: "case-study figures" },
  { re: /\b#?1\s+(ai|software|training)\b|\bnumber one\b/i, label: "ranking superlative" },
];

/** Claims an automated draft or metadata suggestion must not make unless an administrator has verified them. */
export function claimIssues(text: string): string[] {
  return [...new Set(CLAIMS.filter((c) => c.re.test(text)).map((c) => c.label))];
}

export type RoleRow = { id: string; cluster: string | null; score: number | null; isSeed: boolean };

/** Within each cluster the strongest term is PRIMARY and the rest SECONDARY. Unclustered terms stay unassigned. */
export function assignRoles(rows: RoleRow[]): Map<string, "PRIMARY" | "SECONDARY"> {
  const by = new Map<string, RoleRow[]>();
  for (const r of rows) if (r.cluster) by.set(r.cluster.toLowerCase(), [...(by.get(r.cluster.toLowerCase()) ?? []), r]);
  const out = new Map<string, "PRIMARY" | "SECONDARY">();
  for (const g of by.values()) {
    const s = [...g].sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || Number(b.isSeed) - Number(a.isSeed) || a.id.localeCompare(b.id));
    s.forEach((r, i) => out.set(r.id, i === 0 ? "PRIMARY" : "SECONDARY"));
  }
  return out;
}

export const priorityFor = (score: number | null, isSeed: boolean) => (score == null ? (isSeed ? 3 : 4) : score >= 70 ? 1 : score >= 55 ? 2 : score >= 40 ? 3 : score >= 25 ? 4 : 5);

export type QueryAgg = { query: string; clicks: number; impressions: number; position: number };

/** Search Console queries worth tracking: seen often but rarely clicked, or sitting just off page one. Real data only. */
export function opportunityFrom(q: QueryAgg): { kind: "low-ctr" | "near-page-one" | "page-two" ; note: string } | null {
  const ctr = q.impressions ? q.clicks / q.impressions : 0;
  if (q.impressions >= 50 && ctr < 0.02 && q.position <= 20) return { kind: "low-ctr", note: `${q.impressions} impressions, ${(ctr * 100).toFixed(1)}% CTR, average position ${q.position.toFixed(1)} (Search Console, 28 days)` };
  if (q.impressions >= 20 && q.position > 3 && q.position <= 10) return { kind: "near-page-one", note: `Average position ${q.position.toFixed(1)} on ${q.impressions} impressions: a small improvement could lift clicks (Search Console, 28 days)` };
  if (q.impressions >= 20 && q.position > 10 && q.position <= 20) return { kind: "page-two", note: `Average position ${q.position.toFixed(1)} on ${q.impressions} impressions: just off page one (Search Console, 28 days)` };
  return null;
}

/** Two topic titles that would produce overlapping articles: same canonical key, or ≥ 70% of the shorter one's words shared. */
export function similarTopic(a: string, b: string): boolean {
  const ka = canonKey(a), kb = canonKey(b);
  if (!ka || !kb) return false;
  if (ka === kb) return true;
  const sa = new Set(ka.split(" ")), sb = new Set(kb.split(" "));
  const inter = [...sa].filter((x) => sb.has(x)).length;
  return inter / Math.min(sa.size, sb.size) >= 0.7 && Math.min(sa.size, sb.size) >= 3;
}
