import { programmes } from "@/lib/content/programmes";
import { finishingSchool } from "@/lib/content/academy";
import { capabilities } from "@/lib/content/technologies";
import { XR_ENQUIRY_OPTION, XR_PATH, XR_SLUG, xrDefaults } from "@/lib/content/xr-programme";

/**
 * What the original website offers, read from its own content modules (never duplicated). The SEO Engine uses
 * this to point articles at a relevant page, suggest internal links, map keywords to pages and report
 * per-offering performance. `slug` is what articles store in `courseSlug`.
 */
export type Offering = {
  slug: string;
  name: string;
  path: string;
  kind: "programme" | "workshop" | "service";
  /** Human-readable duration as the page states it, when the page states one. */
  duration: string | null;
  /** Value of the Academy enquiry form's "programme" field that corresponds to this offering, if any. */
  enquiryOption: string | null;
  /** Phrases that may be linked to this page when they already appear in an article. */
  anchors: string[];
  /** Page copy used for topic matching. */
  text: string;
};

const enquiryOption: Record<string, string> = {
  "ai-finishing-school": "AI Finishing School",
  "four-week-ai-training": "Four-Week AI Training",
  "software-development-training": "Software Development",
  "two-day-ai-workshop": "Two-Day AI Workshop",
  "college-workshops": "Workshops & Corporate Training",
  [XR_SLUG]: XR_ENQUIRY_OPTION,
};

// Where the page eyebrow is a section label rather than the offering's name.
const displayName: Record<string, string> = { "two-day-ai-workshop": "Two-Day AI Workshop" };

const finishing: Offering = {
  slug: "ai-finishing-school",
  name: "AI Finishing School",
  path: "/academy/programmes/ai-finishing-school",
  kind: "programme",
  duration: finishingSchool.duration,
  enquiryOption: enquiryOption["ai-finishing-school"],
  anchors: ["AI Finishing School", "finishing school"],
  text: [finishingSchool.format, ...finishingSchool.phases.flatMap((p) => [p.title, ...p.items]), ...finishingSchool.outcomes].join(" "),
};

// Flagship programme with its own CMS-editable page. Listed after the AI Finishing School, which keeps first priority.
const xr: Offering = {
  slug: XR_SLUG,
  name: "AR / VR / XR & Spatial Computing",
  path: XR_PATH,
  kind: "programme",
  duration: "4–6 months",
  enquiryOption: enquiryOption[XR_SLUG],
  anchors: ["AR VR course", "AR/VR course", "XR development course", "spatial computing course", "WebXR development course", "3D printing course"],
  text: [xrDefaults.overview, ...xrDefaults.modules.flatMap((m) => [m.title, m.summary, ...m.topics]), ...xrDefaults.deepDives.flatMap((d) => [d.heading, ...d.points])].join(" "),
};

export const offerings: Offering[] = [
  finishing,
  xr,
  ...programmes.map((p): Offering => {
    const name = displayName[p.slug] ?? p.eyebrow.split("·").pop()!.trim();
    return {
      slug: p.slug,
      name,
      path: p.path,
      kind: p.path.startsWith("/academy/workshops/") ? "workshop" : "programme",
      duration: p.facts.find((f) => f.label === "Duration")?.value ?? null,
      enquiryOption: enquiryOption[p.slug] ?? null,
      anchors: [name, name.toLowerCase()],
      text: [p.intro, p.overview.text, ...p.modules.flatMap((m) => [m.title, ...m.items]), ...p.outcomes].join(" "),
    };
  }),
  ...capabilities.map((c): Offering => ({
    slug: c.slug,
    name: c.title,
    path: `/technologies/${c.slug}`,
    kind: "service",
    duration: null,
    enquiryOption: null,
    anchors: [c.title, c.title.toLowerCase()],
    text: [c.metaDescription, ...c.offerings.flatMap((o) => [o.title, o.description])].join(" "),
  })),
];

export const getOffering = (slug: string | null | undefined) => offerings.find((o) => o.slug === slug);
export const offeringByPath = (path: string) => offerings.find((o) => o.path === path);

/** Weeks stated by a duration such as "Four weeks" or "8 weeks"; null when the page gives no fixed length in weeks. */
export function durationWeeks(duration: string | null): number | null {
  if (!duration) return null;
  const words: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12 };
  const m = duration.toLowerCase().match(/^(\d+|one|two|three|four|five|six|seven|eight|nine|ten|twelve)\s+weeks?$/);
  return m ? (Number(m[1]) || words[m[1]]) : null;
}
