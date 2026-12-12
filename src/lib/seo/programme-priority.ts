/**
 * Business pillars and Academy programme priorities for the existing SEO engine (pure: no database).
 * The AI Finishing School stays first; the AR / VR / XR programme is a new high-priority programme ranked
 * directly after it. Nothing here schedules work: it only feeds the existing keyword, content-gap and reporting jobs.
 */

export const PILLARS = [
  { key: "academy", label: "Cognicsa Academy" },
  { key: "software-embedded", label: "Software & Embedded Engineering" },
  { key: "industrial-ai", label: "Industrial AI & Automation" },
] as const;

/** Lower rank = higher priority. Programmes not listed rank after these. */
export const PROGRAMME_PRIORITY: { slug: string; name: string; rank: number; pillar: (typeof PILLARS)[number]["key"] }[] = [
  { slug: "ai-finishing-school", name: "AI Finishing School", rank: 1, pillar: "academy" },
  { slug: "ar-vr-xr-spatial-computing", name: "AR / VR / XR & Spatial Computing", rank: 2, pillar: "academy" },
];
export const programmeRank = (slug: string | null | undefined) => PROGRAMME_PRIORITY.find((p) => p.slug === slug)?.rank ?? 9;

export const XR_AREA = "AR / VR / XR & Spatial Computing";
export const XR_PATH = "/academy/programmes/ar-vr-xr-spatial-computing";
export const XR_COURSE_SLUG = "ar-vr-xr-spatial-computing";

/** Primary keywords the programme page targets. */
export const XR_KEYWORDS = [
  "ar vr course in bangalore",
  "ar vr training in bangalore",
  "augmented reality course",
  "virtual reality course",
  "xr development course",
  "spatial computing course",
  "babylon.js training",
  "webxr development course",
  "unity xr development",
  "unreal engine vr development",
  "3d printing course in bangalore",
  "3d modelling and printing course",
  "photogrammetry training",
  "industrial ar training",
  "mixed reality development",
];

/** Words that make a query part of the AR / VR / XR programme's territory. */
const XR_RE = /\b(ar\s?\/?\s?vr|augmented reality|virtual reality|mixed reality|extended reality|\bxr\b|webxr|spatial computing|babylon\.?js|unity xr|unreal engine|3d (printing|modell?ing|scanning)|photogrammetry|digital twins?|industrial ar)\b/i;
export const isXrTerm = (term: string) => XR_RE.test(term);

/**
 * Supporting articles for the programme. They enter the existing content pipeline as planned topics (never published
 * directly): each still goes through briefing, drafting and the quality checks like any other topic.
 */
export const XR_ARTICLE_TOPICS: { topic: string; keyword: string; category: string }[] = [
  { topic: "What Is Spatial Computing?", keyword: "what is spatial computing", category: "innovation" },
  { topic: "AR vs VR vs MR vs XR: What Is the Difference?", keyword: "ar vs vr vs mr vs xr", category: "innovation" },
  { topic: "Careers in AR and VR Development", keyword: "ar vr developer career", category: "training-and-careers" },
  { topic: "Babylon.js vs Unity vs Unreal Engine for XR Projects", keyword: "babylon.js vs unity vs unreal", category: "software-engineering" },
  { topic: "What Is WebXR?", keyword: "what is webxr", category: "software-engineering" },
  { topic: "How 3D Printing Works", keyword: "how 3d printing works", category: "innovation" },
  { topic: "FDM vs SLA 3D Printing", keyword: "fdm vs sla 3d printing", category: "innovation" },
  { topic: "Photogrammetry Explained: From Photos to 3D Models", keyword: "photogrammetry explained", category: "innovation" },
  { topic: "Digital Twins in Manufacturing", keyword: "digital twins in manufacturing", category: "industrial-automation" },
  { topic: "How AI Is Used in AR and VR", keyword: "ai in ar vr", category: "artificial-intelligence" },
  { topic: "Industrial AR: Use Cases on the Shop Floor", keyword: "industrial ar use cases", category: "industrial-automation" },
  { topic: "VR Training Simulators for Industry", keyword: "vr industrial training simulator", category: "industrial-automation" },
];

/** Guardrails added to the content prompts for XR topics. */
export const XR_GUARDRAILS = [
  "For AR / VR / XR topics: do not claim learners master every XR technology in a short course.",
  "Do not state that specific headsets, printers or scanners are available at Cognicsa unless the programme page marks them available.",
  "Do not claim real-time industrial integrations, partnerships, certifications or placements for the XR programme.",
];
