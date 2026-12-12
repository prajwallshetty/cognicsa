/**
 * Student-focused keyword research set (internships, VTU, training, careers, Karnataka locations) and the rules
 * that classify it. Dependency-free so it can be unit-tested. Nothing here publishes anything, and no search
 * volume, difficulty, CPC or competition value is defined: those come only from a connected data provider.
 */
import { XR_PATH, isXrTerm } from "./programme-priority.ts";

export type Intent = "informational" | "commercial" | "transactional" | "navigational";
/** Same scale as the keyword engine: 1 is highest, 5 lowest. */
export type Priority = 1 | 3 | 4;

export const KEYWORD_CATEGORIES = ["Internship", "Free Internship", "VTU", "Engineering Students", "AI Training", "Software Training", "Career Development", "Location-Based SEO"] as const;
export type Category = (typeof KEYWORD_CATEGORIES)[number];

export const IMPORT_SOURCE = "student-keyword-brief";
export const EXPANSION_SOURCE = "location-expansion";

export const norm = (t: string) => t.toLowerCase().replace(/\s+/g, " ").trim().slice(0, 200);

/**
 * Why a keyword must not be used in public content until someone confirms the offering. Null when it implies no
 * unconfirmed claim. Applied to imported, manually added and AI-discovered keywords alike.
 */
export function claimReason(term: string): string | null {
  const t = norm(term);
  const r: string[] = [];
  if (/\bfree\b/.test(t)) r.push("free internship, training or course");
  if (/\bvtu\b/.test(t)) r.push(/approved/.test(t) ? "VTU approval" : "VTU relationship or eligibility");
  if (/\binternships?\b/.test(t)) r.push("an internship programme");
  if (/\b(paid|unpaid|stipend)\b/.test(t)) r.push("internship pay terms");
  if (/\bcertificat/.test(t)) r.push("a certificate");
  if (/\bplacement\b|job[- ]oriented|job guarantee/.test(t)) r.push("placement or job outcomes");
  if (/industrial training/.test(t)) r.push("an industrial training programme");
  if (/approved|recognised|recognized|affiliated/.test(t) && !/vtu/.test(t)) r.push("official recognition");
  return r.length ? `Confirm Cognicsa really offers: ${r.join(", ")}.` : null;
}

// One list per category. "|n" = navigational, "|i" = informational, "|c" = commercial, "|t" = transactional.
const SETS: Record<Category, string> = {
  Internship: `internship in bangalore|t
internships for engineering students|c
it internship in bangalore|t
software development internship in bangalore|t
ai internship in bangalore|t
machine learning internship in bangalore|t
python internship in bangalore|t
web development internship in bangalore|t
full stack development internship|c
paid internship in bangalore|t
unpaid internship in bangalore|t
offline internship in bangalore|t
online internship for students|c
technical internship for engineering students|c
internship with certificate in bangalore|t
internship with real-time projects|c
summer internship in bangalore|t
internship for freshers in bangalore|t
full stack developer internship|c`,
  "Free Internship": `free internship in bangalore|t
free internships in bangalore for students|t
free coding internship|t
free internship with certificate|t
free ai internship for students|t
free software internship for engineering students|t
free industrial training in bangalore|t
free internship for college students|t
free internship for freshers|t
free summer internship for engineering students|t`,
  VTU: `vtu internship|n
vtu internship for students|i
vtu internship in bangalore|t
free internship for vtu students|t
vtu internship opportunities|i
vtu approved internship|i
internship for vtu engineering students|c
vtu industrial training|i
vtu internship programme|n
vtu internship with certificate|c
vtu computer science internship|c
vtu aiml internship|c
vtu cse internship|c
vtu ise internship|c
vtu ece internship|c
internship for vtu final year students|c
vtu internship for 3rd year students|i
vtu internship for 4th year students|i
vtu project internship|c
vtu internship companies in bangalore|c`,
  "Engineering Students": `internship for engineering students in bangalore|t
internship for computer science students|c
internship for aiml students|c
internship for cse students|c
internship for ise students|c
internship for ece students|c
internship for diploma students|c
internship for bca students|c
internship for mca students|c
internship for bsc computer science students|c
internship for final year engineering students|c
internship for pre-final year students|c
internship for college students in karnataka|c
industrial training for engineering students|c
technical internship for college students|c`,
  "AI Training": `free ai training in bangalore|t
free machine learning course|c
ai engineer training programme|c
industry-oriented ai training|c`,
  "Software Training": `free software development training|c
free python training in bangalore|t
free web development training|c
free technical training for students|c
free programming courses for students|c
software developer training with internship|c
practical software engineering training|c
software development training with certificate|c`,
  "Career Development": `job oriented courses in bangalore|c
placement training for engineering students|c
industry-ready training for graduates|c
it finishing school in bangalore|c
career-focused software training|c
internship and placement training|c
technical skill development for graduates|i
real-world project training for students|c
career development programmes for engineering students|i`,
  "Location-Based SEO": `free internship in bangalore for engineering students|t
ai internship in bengaluru|t
vtu internship in karnataka|t
software internship in bangalore|t
free industrial training in karnataka|t
ai training for students in bangalore|c
internship for engineering students in mangalore|t
software development internship in mysore|t`,
};

/** "Where relevant" combinations for the other target locations. Marked with their own source. */
const EXPANSION = ["mangalore", "mysore", "hubli", "udupi", "dakshina kannada", "karnataka"].flatMap((place) => [
  `internship for engineering students in ${place}`,
  `software development internship in ${place}`,
  `ai training for students in ${place}`,
]);

/** Head term of each group of variants: one page should target it, with the others as secondary phrases. */
const PRIMARY = new Set([
  "internship in bangalore",
  "free internship in bangalore",
  "vtu internship",
  "internship for engineering students in bangalore",
  "ai training for students in bangalore",
  "practical software engineering training",
  "it finishing school in bangalore",
  "vtu internship in karnataka",
]);

const INTENTS: Record<string, Intent> = { i: "informational", c: "commercial", t: "transactional", n: "navigational" };
const PLACES: [RegExp, string][] = [
  [/bangalore|bengaluru/, "Bengaluru"],
  [/mangalore|mangaluru/, "Mangaluru"],
  [/mysore|mysuru/, "Mysuru"],
  [/hubli|hubballi/, "Hubballi"],
  [/udupi/, "Udupi"],
  [/dakshina kannada/, "Dakshina Kannada"],
];
const location = (t: string) => PLACES.find(([re]) => re.test(t))?.[1] ?? "Karnataka";

/** Existing page that already covers the topic. Null = no suitable page exists (see the cluster suggestions). */
export function suggestedPath(term: string): string | null {
  const t = norm(term);
  if (/finishing school|industry-ready|career|placement|job oriented/.test(t)) return "/academy/programmes/ai-finishing-school";
  if (isXrTerm(t)) return XR_PATH;
  if (/internship|industrial training|vtu/.test(t)) return null;
  if (/\bai\b|machine learning/.test(t)) return "/academy/programmes/four-week-ai-training";
  if (/software|python|web development|programming|full stack|project training|technical/.test(t)) return "/academy/programmes/software-development-training";
  return null;
}

function priorityOf(term: string, intent: Intent, primary: boolean): Priority {
  const longTail = term.split(" ").length >= 4;
  const buying = intent === "commercial" || intent === "transactional";
  if (primary || (longTail && buying && suggestedPath(term))) return 1;
  return buying ? 3 : 4;
}

export type KeywordRow = {
  term: string;
  category: Category;
  cluster: string;
  intent: Intent;
  role: "PRIMARY" | "SECONDARY";
  priority: Priority;
  location: string;
  source: string;
  status: "NEW";
  targetPath: string | null;
  needsVerification: boolean;
  verificationNote: string | null;
};

function row(term: string, category: Category, intent: Intent, source: string): KeywordRow {
  const isPrimary = PRIMARY.has(term);
  const note = claimReason(term);
  return { term, category, cluster: category, intent, role: isPrimary ? "PRIMARY" : "SECONDARY", priority: priorityOf(term, intent, isPrimary), location: location(term), source, status: "NEW", targetPath: suggestedPath(term), needsVerification: note !== null, verificationNote: note };
}

/** The full import set, de-duplicated by exact (normalised) term; the first occurrence wins. */
export function studentKeywords(): KeywordRow[] {
  const out = new Map<string, KeywordRow>();
  for (const category of KEYWORD_CATEGORIES) {
    for (const line of SETS[category].split("\n")) {
      const [raw, i] = line.split("|");
      const term = norm(raw);
      if (!out.has(term)) out.set(term, row(term, category, INTENTS[i], IMPORT_SOURCE));
    }
  }
  for (const term of EXPANSION) if (!out.has(term)) out.set(term, row(term, "Location-Based SEO", term.startsWith("ai training") ? "commercial" : "transactional", EXPANSION_SOURCE));
  return [...out.values()];
}

const STOP = new Set(["in", "for", "the", "a", "an", "and", "of", "with"]);
const SAME: Record<string, string> = { bengaluru: "bangalore", internships: "internship", developer: "development", courses: "course", programmes: "programme", mangaluru: "mangalore", mysuru: "mysore", hubballi: "hubli" };
const signature = (term: string) => [...new Set(norm(term).split(/[^a-z0-9]+/).filter((w) => w && !STOP.has(w)).map((w) => SAME[w] ?? w))].sort();

export type Overlap = { kind: "duplicate" | "overlap"; terms: string[] };

/**
 * "duplicate": same words once spelling variants and filler words are removed (they must share one page).
 * "overlap": differ by a single word, so two separate pages would likely compete for the same searcher.
 */
export function keywordOverlaps(terms: string[]): Overlap[] {
  const bySig = new Map<string, string[]>();
  for (const t of terms) {
    const k = signature(t).join(" ");
    bySig.set(k, [...(bySig.get(k) ?? []), t]);
  }
  const out: Overlap[] = [...bySig.values()].filter((v) => v.length > 1).map((v) => ({ kind: "duplicate", terms: v }));
  const heads = [...bySig.values()].map((v) => ({ term: v[0], words: signature(v[0]) }));
  for (let i = 0; i < heads.length; i++) {
    for (let j = i + 1; j < heads.length; j++) {
      const a = heads[i].words, b = heads[j].words;
      const [short, long] = a.length <= b.length ? [a, b] : [b, a];
      const extra = long.filter((w) => !short.includes(w));
      // A different city is a different search, not an overlap.
      if (short.length >= 3 && long.length === short.length + 1 && extra.length === 1 && !PLACES.some(([re]) => re.test(extra[0])) && !/^(karnataka|dakshina|kannada)$/.test(extra[0])) {
        out.push({ kind: "overlap", terms: [heads[i].term, heads[j].term] });
      }
    }
  }
  return out;
}

export type ClusterPlan = { category: Category; landingPage: { path: string; exists: boolean; note: string }; blogTopics: string[] };

/** Suggestions only. New pages and articles are created by an administrator, never automatically. */
export const clusterPlans: ClusterPlan[] = [
  { category: "Internship", landingPage: { path: "/academy/internships", exists: false, note: "Create only once the internship offer (duration, mode, eligibility, pay) is confirmed." }, blogTopics: ["How to choose a software or AI internship in Bengaluru", "What a good internship project looks like, and how to show it in a portfolio"] },
  { category: "Free Internship", landingPage: { path: "/academy/internships", exists: false, note: "Do not create a 'free' page unless a free internship genuinely exists." }, blogTopics: ["Free vs paid internships: what to check before you apply", "How to spot a fake internship or certificate offer"] },
  { category: "VTU", landingPage: { path: "/academy/vtu-students", exists: false, note: "Needs confirmation of how Cognicsa training relates to VTU internship requirements. Never imply approval." }, blogTopics: ["VTU internship requirements: what students should confirm with their college", "Choosing a final-year project domain: AI, full-stack or embedded"] },
  { category: "Engineering Students", landingPage: { path: "/academy/programmes", exists: true, note: "Existing programme overview; add a student-focused section after review." }, blogTopics: ["Skills CSE, ISE and AIML students can build before final year", "A practical roadmap for ECE students moving into embedded and IoT"] },
  { category: "AI Training", landingPage: { path: "/academy/programmes/four-week-ai-training", exists: true, note: "Existing page." }, blogTopics: ["Python to generative AI: what to learn in four weeks", "Beginner machine learning projects worth building"] },
  { category: "Software Training", landingPage: { path: "/academy/programmes/software-development-training", exists: true, note: "Existing page." }, blogTopics: ["Frontend, backend or full-stack: how to choose a path", "Git, testing and code review: habits employers look for"] },
  { category: "Career Development", landingPage: { path: "/academy/programmes/ai-finishing-school", exists: true, note: "Existing page. It states that placement is not guaranteed." }, blogTopics: ["How to prepare for a first technical interview", "Building a graduate portfolio from real projects"] },
  { category: "Location-Based SEO", landingPage: { path: "/academy", exists: true, note: "Use the Academy page. Create city pages only where training or visits really happen there, to avoid thin doorway pages." }, blogTopics: ["Learning AI as an engineering student in Karnataka: classroom and online options"] },
];
