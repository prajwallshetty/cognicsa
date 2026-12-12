import type { Field } from "./sections";
import { AUDIENCE_KEYS, DEEP_DIVE_KEYS, LAB_GROUPS, LAB_MODES, LAB_STATUSES, STAGES } from "../content/xr-programme.ts";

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
  { type: "service", label: "Service", plural: "Services", titleLabel: "Service name", description: "What Cognicsa offers, shown on service pages and the services grid.",
    fields: [ta("summary", "Short description", 400), html("body", "Detailed content"), img("image", "Featured image"), t("icon", "Icon name (optional)", 40), list("features", "Features", [t("text", "Feature", 160)]), list("benefits", "Benefits", [t("text", "Benefit", 160)]), t("related", "Related services (slugs, comma separated)", 300), t("ctaLabel", "Button label", 60), url("ctaHref", "Button link")] },
  { type: "course", label: "Course", plural: "Courses", titleLabel: "Course name", categories: COURSE_CATEGORIES, description: "Training programmes, internships and workshops. No placement guarantees or unverified approvals.",
    fields: [sel("category", "Category", COURSE_CATEGORIES), ta("summary", "Short description", 400), html("description", "Description"), t("duration", "Duration", 80), sel("mode", "Training mode", ["Online", "Offline", "Hybrid"]), list("curriculum", "Curriculum modules", [t("title", "Module", 120), ta("topics", "Topics (one per line)", 800)], 30), list("outcomes", "Learning outcomes", [t("text", "Outcome", 200)]), ta("eligibility", "Eligibility", 600), ta("prerequisites", "Prerequisites", 600), img("image", "Course image"), t("fee", "Fee (only when approved for publication)", 60), sel("feeApproved", "This fee is approved for publication", ["no", "yes"]), t("ctaLabel", "Registration button label", 60), url("ctaHref", "Registration link"), list("faqs", "Course FAQs", [t("q", "Question", 200), ta("a", "Answer", 1200)], 20)] },
  { type: "programme", label: "Programme page", plural: "Programme pages", titleLabel: "Programme name",
    description: "Flagship programme pages built from structured content (slug ar-vr-xr-spatial-computing = the AR / VR / XR page). Empty fields keep the website's default text. No fees, placements, certifications, partnerships or unconfirmed equipment.",
    fields: [
      t("metaTitle", "SEO title", 70), ta("metaDescription", "SEO description", 170), t("h1", "Main heading (H1)", 120), img("ogImage", "Social sharing image"),
      t("eyebrow", "Eyebrow", 80), t("title", "Programme title", 120), t("subtitle", "Subtitle", 200), t("positioning", "Positioning line", 80),
      t("heroHeadline", "Hero headline", 80), ta("heroText", "Hero text", 400), img("heroImage", "Hero image (optional)"), t("heroImageAlt", "Hero image description (alt text)", 200),
      t("primaryCta", "Primary button label", 60), t("secondaryCta", "Enquiry button label", 60),
      t("overviewHeading", "Overview heading", 160), ta("overview", "Overview", 1500), t("duration", "Duration", 80),
      list("format", "Learning format", [t("text", "Item", 120)], 12),
      list("audiences", "Who should join (audience pathways)", [sel("key", "Audience", [...AUDIENCE_KEYS]), t("name", "Name", 80), ta("summary", "Summary", 400), ta("outcomes", "Outcomes (one per line)", 1000), t("modules", "Recommended modules (numbers, comma separated)", 60)], 3),
      list("learn", "What you will learn", [t("title", "Title", 100), ta("text", "Text", 300)], 9),
      list("pathways", "Learning pathways", [t("name", "Name", 80), t("duration", "Duration", 60), ta("summary", "Summary", 400)], 4),
      list("modules", "Curriculum modules", [t("title", "Module", 120), sel("stage", "Stage", [...STAGES]), ta("summary", "Summary", 400), ta("topics", "Topics (one per line)", 1000), ta("practical", "Practical", 400)], 16),
      list("deepDives", "Topic sections (AR, VR, MR, WebXR, modelling, printing, AI, industrial)", [sel("key", "Section", [...DEEP_DIVE_KEYS]), t("heading", "Heading", 120), ta("intro", "Intro", 500), ta("points", "Points (one per line)", 1000), ta("note", "Scope note", 300)], 8),
      list("projects", "Capstone project examples", [t("title", "Title", 120), ta("summary", "Summary", 300), t("skills", "Skills", 160)], 16),
      ta("labIntro", "Lab introduction", 800),
      list("lab", "Lab equipment and software", [sel("group", "Group", [...LAB_GROUPS]), t("name", "Item", 120), t("detail", "Detail / specification", 200), sel("status", "Availability", [...LAB_STATUSES]), sel("mode", "Use", [...LAB_MODES])], 40),
      list("methodology", "How you learn", [t("title", "Title", 100), ta("text", "Text", 300)], 8),
      list("careers", "Career paths", [t("role", "Role", 100), ta("text", "Text", 300)], 10),
      t("startupHeading", "Startup pathway heading", 160), ta("startupText", "Startup pathway text", 800), ta("startupPoints", "Startup pathway points (one per line)", 800),
      list("faculty", "Faculty (real, approved profiles only)", [t("name", "Name", 100), t("role", "Role", 120), ta("bio", "Bio", 600), img("image", "Photo"), sel("approved", "This person agreed to be listed", ["no", "yes"])], 12),
      list("faqs", "FAQs", [t("q", "Question", 200), ta("a", "Answer", 1200)], 20),
      t("finalHeading", "Final call-to-action heading", 160), ta("finalText", "Final call-to-action text", 400),
      list("links", "Related links (site paths)", [t("label", "Label", 80), t("href", "Path, e.g. /academy/programmes", 200)], 10),
    ] },
  { type: "team", label: "Team member", plural: "Team", titleLabel: "Name", description: "People shown on the website. Only people who agreed to be listed.",
    fields: [t("role", "Role", 120), ta("bio", "Bio", 800), img("image", "Photo"), url("linkedin", "LinkedIn (optional)")], needsApproval: { key: "approved", label: "This person has agreed to be listed" } },
  { type: "testimonial", label: "Testimonial", plural: "Testimonials", titleLabel: "Name", description: "Real, approved testimonials only. Publishing requires confirming approval.",
    fields: [ta("quote", "Quote", 800), t("role", "Role", 120), t("organisation", "Organisation", 120), img("image", "Photo (optional)")], needsApproval: { key: "approved", label: "This testimonial is real and the person approved its use" } },
  { type: "faq", label: "FAQ", plural: "FAQs", titleLabel: "Question", description: "Question and answer pairs, reusable across pages.",
    fields: [ta("answer", "Answer", 1500), t("group", "Group (optional)", 80)] },
  { type: "client", label: "Client or partner", plural: "Clients and partners", titleLabel: "Organisation", description: "Organisations shown on the website. Only with their permission; no invented relationships.",
    fields: [sel("relationship", "Relationship", ["Client", "Partner", "Academic partner"]), img("image", "Logo"), url("href", "Website")], needsApproval: { key: "approved", label: "This organisation has agreed to be shown" } },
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
