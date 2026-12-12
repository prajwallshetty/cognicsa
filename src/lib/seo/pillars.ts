/**
 * Cognicsa's three-pillar SEO business positioning.
 * Single source of truth for priority weights, target keywords, URL mapping,
 * cannibalisation detection, and editorial guardrails.
 */
import { XR_COURSE_SLUG, XR_PATH, isXrTerm } from "./programme-priority.ts";

export type PillarKey = "academy" | "software_embedded" | "industrial_ai";

export interface PillarDefinition {
  key: PillarKey;
  name: string;
  shortName: string;
  priorityRank: 1 | 2 | 3;
  priorityLabel: "Highest Priority" | "Secondary Priority" | "Strategic Growth";
  targetAllocationPct: number;
  summary: string;
  primaryTarget: string;
  primaryUrl: string;
  existingUrls: string[];
  courseSlugs: string[];
  coreTopics: string[];
  targetAudience: string;
  seedKeywords: string[];
  matchTerms: string[];
  guardrails: string[];
}

export const PILLAR_KEYS: PillarKey[] = ["academy", "software_embedded", "industrial_ai"];

export const PILLARS: PillarDefinition[] = [
  {
    key: "academy",
    name: "Cognicsa Academy",
    shortName: "Academy",
    priorityRank: 1,
    priorityLabel: "Highest Priority",
    targetAllocationPct: 60,
    summary:
      "Comprehensive industry-oriented AI Finishing School in Bangalore combining Python, software development, AI/ML/DL, Generative AI, LLMs, DevOps, Cloud, QA, real-world projects, Git/GitHub, deployment, portfolio development, and technical interview preparation.",
    primaryTarget: "AI Finishing School in Bangalore",
    primaryUrl: "/academy/programmes/ai-finishing-school",
    existingUrls: [
      "/academy/programmes/ai-finishing-school",
      "/academy/programmes/ar-vr-xr-spatial-computing",
      "/academy",
      "/academy/programmes",
      "/academy/programmes/four-week-ai-training",
      "/academy/programmes/software-development-training",
      "/academy/workshops",
      "/academy/workshops/two-day-ai-workshop",
      "/academy/workshops/college-workshops",
    ],
    courseSlugs: [
      "ai-finishing-school",
      "ar-vr-xr-spatial-computing",
      "four-week-ai-training",
      "software-development-training",
      "two-day-ai-workshop",
      "college-workshops",
    ],
    coreTopics: [
      "Python Programming",
      "Software Development",
      "Artificial Intelligence & Machine Learning",
      "Deep Learning",
      "Generative AI & Large Language Models",
      "DevOps & Cloud Computing",
      "Software Testing & Quality Assurance",
      "Real-world Projects, Git & GitHub",
      "Deployment & Practical Engineering",
      "Portfolio Development & Technical Interview Preparation",
    ],
    targetAudience: "Engineering students, graduates, and aspiring AI/software engineers in Bangalore and India.",
    seedKeywords: [
      "best ai finishing school in bangalore",
      "ai finishing school in bangalore",
      "ai training institute in bangalore",
      "ai and ml course in bangalore",
      "job oriented ai course in bangalore",
      "ai and ml with devops and cloud",
      "ai course for engineering students",
      "industry oriented ai training",
      "software finishing school in bangalore",
      "generative ai training in bangalore",
      // AR / VR / XR & Spatial Computing: high priority, ranked after the AI Finishing School (see allPillarSeedKeywords).
      "ar vr course in bangalore",
      "xr development course",
      "spatial computing course",
      "3d printing course in bangalore",
    ],
    matchTerms: [
      "academy",
      "finishing school",
      "training",
      "course",
      "workshop",
      "internship",
      "student",
      "students",
      "engineering student",
      "python training",
      "software development training",
      "ai course",
      "ml course",
      "genai course",
      "generative ai training",
      "bootcamp",
      "institute",
      "curriculum",
      "portfolio",
      "interview preparation",
      "vtu",
      "btech",
      "college workshop",
      "devops and cloud",
      "ar vr",
      "augmented reality",
      "virtual reality",
      "spatial computing",
      "webxr",
    ],
    guardrails: [
      "Do not create separate competing pages for individual modules that belong to the comprehensive AI Finishing School programme.",
      "Do not claim guaranteed placements, guaranteed jobs, unverified hiring partners, or VTU approval/affiliation unless confirmed by an administrator.",
      "Do not fabricate student counts, placement rates, salary figures, or testimonials.",
      "AR / VR / XR keywords target /academy/programmes/ar-vr-xr-spatial-computing; they never displace the AI Finishing School as the Academy's primary target.",
      "Do not state that XR or 3D printing hardware is available unless the programme page marks it available, and do not claim live industrial integrations.",
    ],
  },
  {
    key: "software_embedded",
    name: "Software & Embedded Engineering",
    shortName: "Software & Embedded",
    priorityRank: 2,
    priorityLabel: "Secondary Priority",
    targetAllocationPct: 25,
    summary:
      "Custom software, enterprise platforms, SaaS, web/mobile applications, API integrations, embedded systems, firmware, IoT product engineering, hardware-software integration, and digital transformation.",
    primaryTarget: "Software & Embedded Engineering Services",
    primaryUrl: "/technologies/software-engineering",
    existingUrls: [
      "/technologies/software-engineering",
      "/technologies/embedded-systems",
      "/technologies/digital-transformation",
      "/technologies",
    ],
    courseSlugs: ["software-engineering", "embedded-systems", "digital-transformation"],
    coreTopics: [
      "Custom Software Development",
      "Enterprise Software & SaaS Development",
      "Web & Mobile Application Development",
      "API Development & Integrations",
      "Embedded Systems & Firmware Development",
      "IoT Product Engineering",
      "Hardware & Software Integration",
      "Digital Transformation",
    ],
    targetAudience: "Startups, SMEs, enterprises, manufacturers, and businesses requiring software or embedded engineering services.",
    seedKeywords: [
      "software development company in bangalore",
      "custom software development",
      "enterprise software development",
      "saas development company",
      "embedded systems development",
      "embedded software development",
      "iot product development",
      "firmware development services",
      "hardware software integration",
      "digital transformation services",
    ],
    matchTerms: [
      "software development",
      "software engineering",
      "custom software",
      "enterprise software",
      "saas",
      "web app",
      "web application",
      "mobile app",
      "api development",
      "erp",
      "crm",
      "embedded",
      "firmware",
      "iot",
      "hardware software",
      "hardware and software",
      "hardware",
      "product engineering",
      "digital transformation",
      "technology consulting",
      "it consulting",
      "warsaw",
      "poland",
    ],
    guardrails: [
      "Do not invent client names, case studies, certifications, or office addresses.",
      "Map related service queries to existing /technologies/* pages before considering any new page.",
    ],
  },
  {
    key: "industrial_ai",
    name: "Industrial AI & Automation",
    shortName: "Industrial AI",
    priorityRank: 3,
    priorityLabel: "Strategic Growth",
    targetAllocationPct: 15,
    summary:
      "Industrial artificial intelligence, AI-powered monitoring, computer/machine vision, predictive maintenance, Industrial IoT, smart factory solutions, edge AI, digital twins, and intelligent automation.",
    primaryTarget: "Industrial AI & Automation Solutions",
    primaryUrl: "/technologies/industrial-automation",
    existingUrls: [
      "/technologies/industrial-automation",
      "/technologies/artificial-intelligence",
      "/innovations",
    ],
    courseSlugs: ["industrial-automation", "artificial-intelligence"],
    coreTopics: [
      "Industrial AI & Analytics",
      "AI-Powered Industrial Monitoring",
      "Computer Vision & Machine Vision",
      "Predictive Maintenance",
      "Industrial IoT (IIoT)",
      "Smart Factory Solutions",
      "Edge AI & Digital Twins",
      "Industrial Automation Integration",
      "AR/VR Industrial Applications",
    ],
    targetAudience: "Factories, manufacturers, facility operators, industrial businesses, and engineering companies.",
    seedKeywords: [
      "industrial ai solutions",
      "industrial ai company in india",
      "ai automation for manufacturing",
      "industrial iot solutions",
      "predictive maintenance solutions",
      "computer vision for manufacturing",
      "smart factory solutions",
      "ai-based industrial monitoring",
      "industrial automation solutions",
    ],
    matchTerms: [
      "industrial ai",
      "industrial automation",
      "industrial iot",
      "iiot",
      "smart factory",
      "predictive maintenance",
      "computer vision",
      "machine vision",
      "equipment monitoring",
      "industrial monitoring",
      "manufacturing",
      "edge ai",
      "digital twin",
      "digital twins",
      "ai automation",
      "ai agent",
      "chatbot",
      "artificial intelligence",
      "machine learning",
      "generative ai",
      "llm application",
      "innovations",
    ],
    guardrails: [
      "Do not invent industrial deployments, factory references, ROI percentages, or certifications.",
      "Do not fabricate AR/VR products or hardware specs that are not listed on the website.",
    ],
  },
];

export const PILLAR_MAP: Record<PillarKey, PillarDefinition> = {
  academy: PILLARS[0],
  software_embedded: PILLARS[1],
  industrial_ai: PILLARS[2],
};

export const CAMPAIGN_STAGES = [
  { stepOrder: 1, key: "load_config", label: "Loading business profile" },
  { stepOrder: 2, key: "audit_pages", label: "Auditing existing pages" },
  { stepOrder: 3, key: "keyword_research", label: "Researching keywords" },
  { stepOrder: 4, key: "intent_analysis", label: "Analysing search intent" },
  { stepOrder: 5, key: "keyword_mapping", label: "Mapping keywords to URLs" },
  { stepOrder: 6, key: "content_gaps", label: "Identifying content gaps" },
  { stepOrder: 7, key: "generate_content", label: "Generating content" },
  { stepOrder: 8, key: "onpage_seo", label: "Optimising on-page SEO" },
  { stepOrder: 9, key: "internal_links", label: "Checking internal links" },
  { stepOrder: 10, key: "technical_seo", label: "Validating technical SEO" },
  { stepOrder: 11, key: "save_drafts", label: "Saving drafts" },
  { stepOrder: 12, key: "generate_report", label: "Generating performance report" },
] as const;

export type CampaignStageKey = (typeof CAMPAIGN_STAGES)[number]["key"];

export function getPillar(key: string | null | undefined): PillarDefinition {
  if (key === "software_embedded" || key === "industrial_ai" || key === "academy") {
    return PILLAR_MAP[key];
  }
  return PILLAR_MAP.academy;
}

export function pillarForCourseSlug(slug: string | null | undefined): PillarKey {
  if (!slug) return "academy";
  for (const p of PILLARS) {
    if (p.courseSlugs.includes(slug)) return p.key;
  }
  return "academy";
}

export function pillarForPath(path: string | null | undefined): PillarKey | null {
  if (!path) return null;
  const norm = path.toLowerCase().replace(/^https?:\/\/[^/]+/, "").replace(/[?#].*$/, "").replace(/\/+$/, "") || "/";
  if (norm.startsWith("/academy")) return "academy";
  if (norm.startsWith("/technologies/software-engineering") || norm.startsWith("/technologies/embedded-systems") || norm.startsWith("/technologies/digital-transformation")) {
    return "software_embedded";
  }
  if (norm.startsWith("/technologies/industrial-automation") || norm.startsWith("/technologies/artificial-intelligence") || norm.startsWith("/innovations")) {
    return "industrial_ai";
  }
  if (norm === "/technologies") return "software_embedded";
  return null;
}

/**
 * Classifies a keyword or topic string into one of the three Cognicsa business pillars.
 * Uses deterministic weighted term matching so Academy always wins ties on training/programme intent.
 */
export function classifyPillar(text: string, hintPath?: string | null): PillarKey {
  const fromPath = pillarForPath(hintPath);
  const lower = text.toLowerCase();

  // Strong explicit checks first to prevent "ai automation" matching Academy's "ai" or vice versa
  if (/(finishing school|training institute|course|workshop|internship|for engineering students|btech|vtu|bootcamp|syllabus|curriculum|software finishing)/.test(lower)) {
    return "academy";
  }
  if (/(industrial ai|smart factory|predictive maintenance|computer vision|machine vision|iiot|industrial iot|industrial automation|edge ai|digital twin|manufacturing|equipment monitoring)/.test(lower)) {
    return "industrial_ai";
  }
  if (/(embedded|firmware|hardware software|hardware and software|iot product|custom software|enterprise software|saas development|web application|mobile app|api development|erp|crm|digital transformation)/.test(lower)) {
    return "software_embedded";
  }

  let best: PillarKey = fromPath ?? "academy";
  let bestScore = fromPath ? 0.5 : 0;

  for (const pillar of PILLARS) {
    let score = 0;
    for (const term of pillar.matchTerms) {
      if (lower.includes(term)) {
        score += term.includes(" ") ? 2 : 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      best = pillar.key;
    }
  }
  return best;
}

/**
 * Maps a keyword to the best EXISTING URL on cognicsa.com first.
 * Never invents new URLs and keeps Academy programme modules consolidated on /academy/programmes/ai-finishing-school.
 */
export function mapKeywordToTargetUrl(term: string, pillar: PillarKey): { targetUrl: string; courseSlug: string; reason: string } {
  const lower = term.toLowerCase();

  if (pillar === "academy") {
    if (isXrTerm(lower)) {
      return { targetUrl: XR_PATH, courseSlug: XR_COURSE_SLUG, reason: "Matches the AR / VR / XR & Spatial Computing programme page." };
    }
    if (/(four[- ]?week|4[- ]?week)/.test(lower)) {
      return { targetUrl: "/academy/programmes/four-week-ai-training", courseSlug: "four-week-ai-training", reason: "Matches the four-week AI training programme page." };
    }
    if (/(two[- ]?day|2[- ]?day)/.test(lower)) {
      return { targetUrl: "/academy/workshops/two-day-ai-workshop", courseSlug: "two-day-ai-workshop", reason: "Matches the two-day AI workshop page." };
    }
    if (/(college workshop|faculty|campus)/.test(lower)) {
      return { targetUrl: "/academy/workshops/college-workshops", courseSlug: "college-workshops", reason: "Matches the college workshops page." };
    }
    if (/(^software development training|full stack development course|python training)/.test(lower) && !/(ai|ml|finishing|devops)/.test(lower)) {
      return { targetUrl: "/academy/programmes/software-development-training", courseSlug: "software-development-training", reason: "Matches the software development training programme page." };
    }
    // Primary rule: consolidate AI Finishing School, AI/ML, GenAI, DevOps+Cloud, and comprehensive programme keywords on the flagship page.
    return {
      targetUrl: "/academy/programmes/ai-finishing-school",
      courseSlug: "ai-finishing-school",
      reason: "Consolidates comprehensive programme intent onto the flagship AI Finishing School page (highest priority).",
    };
  }

  if (pillar === "software_embedded") {
    if (/(embedded|firmware|iot product|hardware)/.test(lower)) {
      return { targetUrl: "/technologies/embedded-systems", courseSlug: "embedded-systems", reason: "Matches the existing Embedded Systems & IoT service page." };
    }
    if (/(digital transformation|consulting)/.test(lower)) {
      return { targetUrl: "/technologies/digital-transformation", courseSlug: "digital-transformation", reason: "Matches the existing Digital Transformation service page." };
    }
    return { targetUrl: "/technologies/software-engineering", courseSlug: "software-engineering", reason: "Matches the existing Software Engineering service page." };
  }

  // industrial_ai
  if (/(computer vision|machine vision|edge ai|digital twin|predictive maintenance|smart factory|industrial monitoring|industrial iot|iiot|industrial automation|manufacturing)/.test(lower)) {
    return { targetUrl: "/technologies/industrial-automation", courseSlug: "industrial-automation", reason: "Matches the existing Industrial Automation & AI service page." };
  }
  return { targetUrl: "/technologies/artificial-intelligence", courseSlug: "artificial-intelligence", reason: "Matches the existing Artificial Intelligence capability page." };
}

export interface CannibalisationWarning {
  cluster: string;
  normalizedIntent: string;
  keywords: { id: string; term: string; targetPath: string | null }[];
  urls: string[];
  recommendedUrl: string;
  recommendation: string;
}

const normForOverlap = (t: string) =>
  t
    .toLowerCase()
    .replace(/\bbengaluru\b/g, "bangalore")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\b(in|for|the|and|with|to|of|a|an|best|top|services|solutions)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/**
 * Detects keyword cannibalisation where multiple keywords with overlapping intent point to
 * different URLs, and recommends consolidating onto one authoritative existing page.
 */
export function detectCannibalisation(
  rows: { id: string; term: string; targetPath: string | null; intent: string | null; cluster: string | null }[],
): CannibalisationWarning[] {
  const groups = new Map<string, typeof rows>();
  for (const r of rows) {
    if (!r.targetPath) continue;
    const key = normForOverlap(r.term);
    if (!key || key.split(" ").length < 2) continue;
    const list = groups.get(key) ?? [];
    list.push(r);
    groups.set(key, list);
  }

  const warnings: CannibalisationWarning[] = [];
  for (const [key, list] of groups) {
    const urls = [...new Set(list.map((r) => r.targetPath!).filter(Boolean))];
    if (urls.length <= 1) continue;
    const pillar = classifyPillar(list[0].term, urls[0]);
    const preferred = mapKeywordToTargetUrl(list[0].term, pillar).targetUrl;
    const recommendedUrl = urls.includes(preferred) ? preferred : urls[0];
    warnings.push({
      cluster: list[0].cluster ?? key,
      normalizedIntent: list[0].intent ?? "unspecified",
      keywords: list.map((r) => ({ id: r.id, term: r.term, targetPath: r.targetPath })),
      urls,
      recommendedUrl,
      recommendation: `Consolidate ${urls.length} competing targets (${urls.join(", ")}) onto ${recommendedUrl} to avoid keyword cannibalisation.`,
    });
  }
  return warnings;
}

/**
 * Computes initial 60/25/15 content allocation weights, optionally adjusting up to ±10%
 * based on actual measured Search Console demand without exceeding safe bounds.
 */
export function computePillarAllocation(impressionsByPillar?: Partial<Record<PillarKey, number>>): Record<PillarKey, number> {
  const base: Record<PillarKey, number> = {
    academy: 60,
    software_embedded: 25,
    industrial_ai: 15,
  };
  if (!impressionsByPillar) return base;
  const total = (impressionsByPillar.academy ?? 0) + (impressionsByPillar.software_embedded ?? 0) + (impressionsByPillar.industrial_ai ?? 0);
  if (total < 100) return base;

  // Gentle adaptive blend: 80% business priority + 20% measured Search Console share, keeping Academy highest.
  const blended: Record<PillarKey, number> = {
    academy: Math.round(base.academy * 0.8 + (((impressionsByPillar.academy ?? 0) / total) * 100) * 0.2),
    software_embedded: Math.round(base.software_embedded * 0.8 + (((impressionsByPillar.software_embedded ?? 0) / total) * 0.2)),
    industrial_ai: Math.round(base.industrial_ai * 0.8 + (((impressionsByPillar.industrial_ai ?? 0) / total) * 0.2)),
  };
  // Keep Academy strictly highest priority
  if (blended.academy < 50) blended.academy = 50;
  const rest = 100 - blended.academy;
  const seShare = base.software_embedded / (base.software_embedded + base.industrial_ai);
  blended.software_embedded = Math.round(rest * seShare);
  blended.industrial_ai = rest - blended.software_embedded;
  return blended;
}

export const allPillarSeedKeywords = () =>
  PILLARS.flatMap((p) =>
    p.seedKeywords.map((term) => ({
      term,
      pillar: p.key,
      cluster: p.name,
      ...mapKeywordToTargetUrl(term, p.key),
      // The AR / VR programme is high priority but ranks one step below the AI Finishing School.
      priority: p.priorityRank + (mapKeywordToTargetUrl(term, p.key).courseSlug === XR_COURSE_SLUG ? 1 : 0),
    })),
  );
