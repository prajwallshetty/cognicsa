import type { Field } from "./sections";

/** Structured content modules. One schema-driven CRUD engine serves all of them (src/lib/cms/entries.ts). */
export type EntryTypeDef = { type: string; label: string; plural: string; description: string; fields: Field[]; titleLabel: string; needsApproval?: { key: string; label: string }; categories?: string[] };

const t = (key: string, label: string, max = 200): Field => ({ key, label, type: "text", max });
const ta = (key: string, label: string, max = 2000): Field => ({ key, label, type: "textarea", max });
const html = (key: string, label: string): Field => ({ key, label, type: "html", max: 30000 });
const img = (key: string, label: string): Field => ({ key, label, type: "image" });
const url = (key: string, label: string): Field => ({ key, label, type: "url", max: 500 });
const sel = (key: string, label: string, options: string[]): Field => ({ key, label, type: "select", options });
const list = (key: string, label: string, fields: Field[], max = 30): Field => ({ key, label, type: "list", fields, max });
const approve = (label: string): Field => sel("approved", label, ["no", "yes"]);

export const COURSE_CATEGORIES = ["AI training", "Software development", "Industrial training", "Student internship", "Finishing school", "Technical workshop"];

export const entryTypes: EntryTypeDef[] = [
  // Service and course fields mirror the live page templates: a published entry whose slug matches an existing page
  // replaces that page's content field by field (empty fields keep the built-in text). See src/lib/cms/live-content.ts.
  { type: "service", label: "Service", plural: "Services", titleLabel: "Service name", description: "Technologies service pages (/technologies/…). Editing a published service changes its live page; unpublishing returns the page to its built-in content.",
    fields: [ta("summary", "Short description (cards and listings)", 400), t("metaTitle", "SEO title", 120), ta("metaDescription", "Meta description", 320), t("heroTitle", "Page headline", 160), ta("heroIntro", "Introduction", 800),
      list("offerings", "What we offer", [t("title", "Title", 120), ta("description", "Description", 600)]), list("scenarios", "Example scenarios", [t("title", "Title", 120), ta("description", "Description", 600)]),
      list("deliverables", "Deliverables", [t("text", "Deliverable", 200)]), list("stack", "Technology stack", [t("group", "Group", 80), ta("items", "Technologies (one per line)", 800)], 12), list("faqs", "FAQs", [t("q", "Question", 200), ta("a", "Answer", 1200)], 20)] },
  { type: "course", label: "Course", plural: "Courses", titleLabel: "Course name", categories: COURSE_CATEGORIES, description: "Academy programme and workshop pages. Editing a published course changes its live page. No placement guarantees or unverified approvals.",
    fields: [sel("category", "Category", COURSE_CATEGORIES), ta("summary", "Short description (cards and listings)", 400), t("duration", "Duration", 80), sel("mode", "Training mode", ["Offline", "Online", "Hybrid"]),
      t("metaTitle", "SEO title", 120), ta("metaDescription", "Meta description", 320), t("eyebrow", "Eyebrow label", 120), t("headline", "Page headline", 200), ta("intro", "Introduction", 1000),
      list("facts", "Key facts", [t("label", "Label", 60), t("value", "Value", 160)], 8), t("overviewHeading", "Overview heading", 200), ta("overviewText", "Overview text", 1500), ta("audience", "Who it is for", 1000),
      t("curriculumHeading", "Curriculum heading", 200), list("modules", "Curriculum modules", [t("title", "Module", 160), t("when", "When (optional)", 60), ta("items", "Topics (one per line)", 1500)], 30),
      list("outcomes", "Learning outcomes", [t("text", "Outcome", 300)]), list("faqs", "FAQs", [t("q", "Question", 200), ta("a", "Answer", 1200)], 20), t("enquiryCta", "Enquiry button label", 60),
      t("fee", "Fee (only when approved for publication)", 60), sel("feeApproved", "This fee is approved for publication", ["no", "yes"]), t("ctaLabel", "Card button label", 60), url("ctaHref", "Card button link")] },
  { type: "team", label: "Team member", plural: "Team", titleLabel: "Name", description: "People shown on the website. Only people who agreed to be listed.",
    fields: [t("role", "Role", 120), ta("bio", "Bio", 800), img("image", "Photo"), url("linkedin", "LinkedIn (optional)"), approve("This person has agreed to be listed")], needsApproval: { key: "approved", label: "This person has agreed to be listed" } },
  { type: "testimonial", label: "Testimonial", plural: "Testimonials", titleLabel: "Name", description: "Real, approved testimonials only. Publishing requires confirming approval.",
    fields: [ta("quote", "Quote", 800), t("role", "Role", 120), t("organisation", "Organisation", 120), img("image", "Photo (optional)"), approve("This testimonial is real and the person approved its use")], needsApproval: { key: "approved", label: "This testimonial is real and the person approved its use" } },
  { type: "faq", label: "FAQ", plural: "FAQs", titleLabel: "Question", description: "Question and answer pairs, reusable across pages.",
    fields: [ta("answer", "Answer", 1500), t("group", "Group (optional)", 80)] },
  { type: "client", label: "Client or partner", plural: "Clients and partners", titleLabel: "Organisation", description: "Organisations shown on the website. Only with their permission; no invented relationships.",
    fields: [sel("relationship", "Relationship", ["Client", "Partner", "Academic partner"]), img("image", "Logo"), url("href", "Website"), approve("This organisation has agreed to be shown")], needsApproval: { key: "approved", label: "This organisation has agreed to be shown" } },
  { type: "company", label: "Company information", plural: "Company information", titleLabel: "Section", description: "About, overview, mission, vision, values and leadership text (existing approved wording first).",
    fields: [html("body", "Content"), img("image", "Image")] },
  { type: "reusable", label: "Reusable block", plural: "Reusable content", titleLabel: "Block name", description: "Sections maintained once and inserted into many pages (CTA, contact, FAQ group, feature grid…).", fields: [] },
];

export const entryDef = (type: string) => entryTypes.find((e) => e.type === type);

/** Affirmative claims the CMS refuses to publish for courses and warns about elsewhere. */
const CLAIMS: [RegExp, string][] = [
  [/\b(100\s?%|guaranteed|assured)\s+(placement|job|jobs|internship|selection)\b|\bplacement\s+(guarantee|assurance)\b|\bjob\s+guarantee\b/i, "a placement or job guarantee"],
  [/\b(ugc|aicte|vtu|anna university|iso)\b[^.]{0,30}\b(approved|recogni[sz]ed|certified|affiliated|accredited)\b/i, "an approval, recognition or certification"],
];
export function claimProblems(text: string): string[] {
  return CLAIMS.filter(([re]) => re.test(text)).map(([, what]) => what);
}
