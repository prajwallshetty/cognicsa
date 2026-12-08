/**
 * Page-builder section registry (pure: no database, no React). One definition per section type drives the editor form,
 * server-side validation and the public renderer, so a section can never be saved in a shape the site cannot render.
 */
export type FieldType = "text" | "textarea" | "html" | "image" | "url" | "select" | "number" | "bool" | "list";
export type Field = {
  key: string;
  label: string;
  type: FieldType;
  options?: string[];
  fields?: Field[]; // for "list": the fields of each item
  max?: number; // max characters (text types) or max items (list)
  help?: string;
};
export type SectionDef = { type: string; label: string; description: string; fields: Field[] };
export type Section = {
  id: string;
  type: string;
  data: Record<string, unknown>;
  hidden?: boolean;
  /** Presentation. `mobile`: "show" | "hide"; `width`: container width; `align`: text alignment; `bg`: background tone. */
  layout?: { width?: "narrow" | "normal" | "wide"; align?: "left" | "center"; bg?: "white" | "soft" | "dark"; mobile?: "show" | "hide"; desktop?: "show" | "hide"; reverse?: boolean };
};

const t = (key: string, label: string, max = 200, help?: string): Field => ({ key, label, type: "text", max, help });
const ta = (key: string, label: string, max = 2000): Field => ({ key, label, type: "textarea", max });
const img = (key: string, label: string): Field => ({ key, label, type: "image" });
const url = (key: string, label: string): Field => ({ key, label, type: "url", max: 500 });
const list = (key: string, label: string, fields: Field[], max = 24): Field => ({ key, label, type: "list", fields, max });
const sel = (key: string, label: string, options: string[]): Field => ({ key, label, type: "select", options });
const cta = [t("ctaLabel", "Button label", 60), url("ctaHref", "Button link")];

export const sectionDefs: SectionDef[] = [
  { type: "hero", label: "Hero", description: "Large heading, supporting text, buttons and an optional image.", fields: [t("eyebrow", "Eyebrow", 80), t("heading", "Heading", 160), ta("text", "Supporting text", 600), ...cta, t("secondaryLabel", "Second button label", 60), url("secondaryHref", "Second button link"), img("image", "Image"), t("imageAlt", "Image description (alt text)", 200)] },
  { type: "text", label: "Text and content", description: "A heading and formatted text.", fields: [t("heading", "Heading", 160), { key: "body", label: "Content", type: "html", max: 30000 }] },
  { type: "image", label: "Image", description: "A single image with an optional caption.", fields: [img("image", "Image"), t("alt", "Image description (alt text)", 200), t("caption", "Caption", 300)] },
  { type: "split", label: "Image and text", description: "Image beside text. Use Layout → Reverse to swap sides.", fields: [t("heading", "Heading", 160), { key: "body", label: "Content", type: "html", max: 10000 }, img("image", "Image"), t("alt", "Image description (alt text)", 200), ...cta] },
  { type: "video", label: "Video", description: "An uploaded MP4 or a YouTube/Vimeo link.", fields: [t("heading", "Heading", 160), url("src", "Video file or YouTube/Vimeo link"), img("poster", "Poster image"), t("caption", "Caption", 300)] },
  { type: "services", label: "Services grid", description: "Cards for your published services, or a list you enter here.", fields: [t("heading", "Heading", 160), ta("intro", "Intro", 500), sel("source", "Cards come from", ["entries", "manual"]), { key: "limit", label: "Max cards (from services)", type: "number" }, list("items", "Manual cards", [t("title", "Title", 100), ta("text", "Text", 400), url("href", "Link")])] },
  { type: "features", label: "Feature cards", description: "Short cards describing features or benefits.", fields: [t("heading", "Heading", 160), ta("intro", "Intro", 500), list("items", "Cards", [t("title", "Title", 100), ta("text", "Text", 400), t("icon", "Icon name (optional)", 40)])] },
  { type: "stats", label: "Statistics", description: "Numbers you can substantiate. Never publish a figure you cannot back up.", fields: [t("heading", "Heading", 160), list("items", "Figures", [t("value", "Value", 30), t("label", "Label", 100)], 8)] },
  { type: "testimonials", label: "Testimonials", description: "Approved testimonials only.", fields: [t("heading", "Heading", 160), sel("source", "Cards come from", ["entries", "manual"]), { key: "limit", label: "Max items (from testimonials)", type: "number" }, list("items", "Manual testimonials", [ta("quote", "Quote", 600), t("name", "Name", 100), t("role", "Role / organisation", 120)])] },
  { type: "team", label: "Team", description: "Team members from the Team module, or entered here.", fields: [t("heading", "Heading", 160), sel("source", "Members come from", ["entries", "manual"]), { key: "limit", label: "Max members (from team)", type: "number" }, list("items", "Manual members", [t("name", "Name", 100), t("role", "Role", 120), ta("bio", "Bio", 500), img("image", "Photo")])] },
  { type: "logos", label: "Client logos", description: "Logos of organisations that have approved being shown.", fields: [t("heading", "Heading", 160), list("items", "Logos", [img("image", "Logo"), t("name", "Organisation", 100), url("href", "Link")], 30)] },
  { type: "cta", label: "Call to action", description: "A prominent heading and button.", fields: [t("heading", "Heading", 160), ta("text", "Text", 500), ...cta] },
  { type: "faq", label: "FAQ", description: "Questions and answers (also exposed to search engines by the site).", fields: [t("heading", "Heading", 160), sel("source", "Questions come from", ["entries", "manual"]), { key: "limit", label: "Max questions (from FAQs)", type: "number" }, list("items", "Manual questions", [t("q", "Question", 200), ta("a", "Answer", 1500)], 40)] },
  { type: "pricing", label: "Pricing", description: "Plans or fees. Only publish approved prices.", fields: [t("heading", "Heading", 160), ta("intro", "Intro", 500), list("items", "Plans", [t("name", "Name", 80), t("price", "Price (as approved)", 60), t("period", "Period", 40), ta("features", "Features (one per line)", 800), t("ctaLabel", "Button label", 60), url("ctaHref", "Button link")], 6)] },
  { type: "contact", label: "Contact", description: "Contact details, with an optional form built in Forms.", fields: [t("heading", "Heading", 160), ta("text", "Text", 500), t("formSlug", "Form (slug from Forms)", 80), sel("showDetails", "Show company contact details", ["yes", "no"])] },
  { type: "courses", label: "Course listing", description: "Published courses from the Courses module.", fields: [t("heading", "Heading", 160), ta("intro", "Intro", 500), t("category", "Only this category (optional)", 80), { key: "limit", label: "Max courses", type: "number" }] },
  { type: "internship", label: "Internship information", description: "Facts about an internship programme. State only what is true.", fields: [t("heading", "Heading", 160), ta("intro", "Intro", 800), list("items", "Details", [t("label", "Label (e.g. Duration)", 60), t("value", "Value", 200)], 12), ...cta] },
  { type: "html", label: "Custom HTML (restricted)", description: "Basic formatting, tables, links and images only. Scripts, iframes, forms and styles are removed.", fields: [{ key: "html", label: "HTML", type: "html", max: 30000 }] },
  { type: "spacer", label: "Spacer / divider", description: "Vertical space, optionally with a line.", fields: [sel("size", "Size", ["small", "medium", "large"]), sel("line", "Show a line", ["no", "yes"])] },
  { type: "reusable", label: "Reusable section", description: "Inserts a block maintained once in Reusable content.", fields: [t("entryId", "Reusable block (pick from Reusable content)", 60)] },
];

export const sectionTypes = sectionDefs.map((d) => d.type);
export const defOf = (type: string) => sectionDefs.find((d) => d.type === type);
export const MAX_SECTIONS = 80;

/** Characters allowed in a URL stored by the CMS: absolute http(s), mailto/tel, site-relative or an in-page anchor. */
export function safeUrl(v: unknown): string {
  const s = String(v ?? "").trim();
  if (!s) return "";
  if (/^(https?:\/\/|mailto:|tel:|\/(?!\/)|#)/i.test(s) && !/[\s<>"'`]/.test(s)) return s.slice(0, 500);
  return "";
}

const clip = (v: unknown, max = 5000) => String(v ?? "").replace(/\u0000/g, "").slice(0, max);

function cleanValue(f: Field, v: unknown, sanitizeHtml: (s: string) => string): unknown {
  switch (f.type) {
    case "text": case "textarea": return clip(v, f.max ?? 2000);
    case "html": return sanitizeHtml(clip(v, f.max ?? 30000));
    case "url": return safeUrl(v);
    case "image": { const s = String(v ?? "").trim(); return /^\/media\/[A-Za-z0-9/_.\-]+$/.test(s) || /^https:\/\/[^\s<>"']+$/.test(s) ? s.slice(0, 500) : /^\/[A-Za-z0-9/_.\-]+$/.test(s) ? s.slice(0, 500) : ""; }
    case "select": return f.options?.includes(String(v)) ? String(v) : f.options?.[0] ?? "";
    case "number": { const n = Number(v); return Number.isFinite(n) ? Math.max(0, Math.min(1000, Math.round(n))) : 0; }
    case "bool": return v === true || v === "true";
    case "list": return (Array.isArray(v) ? v : []).slice(0, f.max ?? 24).map((it) => cleanObject(f.fields ?? [], it, sanitizeHtml));
  }
}
function cleanObject(fields: Field[], v: unknown, sanitizeHtml: (s: string) => string): Record<string, unknown> {
  const src = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const f of fields) out[f.key] = cleanValue(f, src[f.key], sanitizeHtml);
  return out;
}

const LAYOUT = { width: ["narrow", "normal", "wide"], align: ["left", "center"], bg: ["white", "soft", "dark"], mobile: ["show", "hide"], desktop: ["show", "hide"] } as const;

/** Validates and normalises a section list from the editor. Unknown types are rejected; every value is clipped and cleaned. */
export function validateSections(input: unknown, sanitizeHtml: (s: string) => string): { ok: true; sections: Section[] } | { ok: false; error: string } {
  if (!Array.isArray(input)) return { ok: false, error: "Sections must be a list." };
  if (input.length > MAX_SECTIONS) return { ok: false, error: `A page can have at most ${MAX_SECTIONS} sections.` };
  const seen = new Set<string>();
  const out: Section[] = [];
  for (const [i, raw] of input.entries()) {
    const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
    const def = defOf(String(r.type));
    if (!def) return { ok: false, error: `Section ${i + 1} has an unknown type "${clip(r.type, 40)}".` };
    let id = /^[A-Za-z0-9_-]{4,40}$/.test(String(r.id)) ? String(r.id) : "";
    if (!id || seen.has(id)) id = `s${Math.random().toString(36).slice(2, 10)}`;
    seen.add(id);
    const lay = (r.layout && typeof r.layout === "object" ? r.layout : {}) as Record<string, unknown>;
    const layout: NonNullable<Section["layout"]> = {};
    for (const k of Object.keys(LAYOUT) as (keyof typeof LAYOUT)[]) if ((LAYOUT[k] as readonly string[]).includes(String(lay[k]))) (layout as Record<string, unknown>)[k] = lay[k];
    if (lay.reverse === true) layout.reverse = true;
    out.push({ id, type: def.type, data: cleanObject(def.fields, r.data, sanitizeHtml), hidden: r.hidden === true || undefined, layout });
  }
  return { ok: true, sections: out };
}

export function newSection(type: string): Section {
  const def = defOf(type);
  const data: Record<string, unknown> = {};
  for (const f of def?.fields ?? []) data[f.key] = f.type === "list" ? [] : f.type === "select" ? f.options?.[0] ?? "" : f.type === "number" ? 6 : "";
  return { id: `s${Math.random().toString(36).slice(2, 10)}`, type, data, layout: {} };
}

/** A plain-text summary of what a section contains (used in the editor list and in revision comparisons). */
export function sectionSummary(s: Section): string {
  const d = s.data;
  const first = ["heading", "title", "eyebrow", "caption", "text", "quote", "html", "body"].map((k) => String(d[k] ?? "").replace(/<[^>]+>/g, " ").trim()).find(Boolean);
  return (first ?? "").slice(0, 80);
}
