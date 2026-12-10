/**
 * Merges published CMS service and course entries onto the website's built-in content. Pure (no I/O) and unit-tested.
 * A non-empty CMS field replaces the built-in value; an empty one keeps it. Without a CMS entry the page is unchanged.
 */
import { Layers3 } from "lucide-react";
import type { Capability } from "@/lib/content/technologies";
import type { Programme } from "@/lib/content/programmes";

export type LiveEntry = { slug: string; title: string; data: Record<string, unknown> };
type Row = Record<string, unknown>;

const s = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const rows = (v: unknown): Row[] => (Array.isArray(v) ? v.filter((x): x is Row => Boolean(x) && typeof x === "object") : []);
const lines = (v: unknown) => s(v).split("\n").map((x) => x.trim()).filter(Boolean);
const pick = (cms: unknown, fallback: string) => s(cms) || fallback;
/** A CMS list replaces the built-in list only when it has at least one complete item. */
function list<T>(cms: unknown, map: (r: Row) => T | null, fallback: T[]): T[] {
  const out = rows(cms).map(map).filter((x): x is T => x !== null);
  return out.length ? out : fallback;
}
const pair = (a: string, b: string) => (r: Row) => (s(r[a]) && s(r[b]) ? ({ [a]: s(r[a]), [b]: s(r[b]) } as never) : null);

export const servicePath = (slug: string) => `/technologies/${slug}`;

export function liveCapability(base: Capability | undefined, e: LiveEntry | null): Capability | null {
  if (!e) return base ?? null;
  const d = e.data;
  const title = pick(e.title, base?.title ?? "");
  const stack = list(d.stack, (r) => (s(r.group) && lines(r.items).length ? { group: s(r.group), items: lines(r.items) } : null), base?.stack ?? []);
  return {
    slug: base?.slug ?? e.slug,
    href: base?.href ?? servicePath(e.slug),
    icon: base?.icon ?? Layers3,
    title,
    short: pick(d.summary, base?.short ?? ""),
    metaTitle: pick(d.metaTitle, base?.metaTitle ?? title),
    metaDescription: pick(d.metaDescription, base?.metaDescription ?? s(d.summary)),
    heroTitle: pick(d.heroTitle, base?.heroTitle ?? title),
    heroIntro: pick(d.heroIntro, base?.heroIntro ?? s(d.summary)),
    offerings: list(d.offerings, pair("title", "description"), base?.offerings ?? []),
    scenarios: list(d.scenarios, pair("title", "description"), base?.scenarios ?? []),
    deliverables: list(d.deliverables, (r) => s(r.text) || null, base?.deliverables ?? []),
    stack,
    faqs: list(d.faqs, pair("q", "a"), base?.faqs ?? []),
  };
}

export const coursePath = (slug: string, base?: Programme) => base?.path ?? `/academy/programmes/${slug}`;
const modeOf = (m: unknown) => (m === "Online" ? ["Online"] : m === "Hybrid" ? ["Onsite", "Online"] : ["Onsite"]);

export function liveProgramme(base: Programme | undefined, e: LiveEntry | null): Programme | null {
  if (!e) return base ?? null;
  const d = e.data;
  const name = pick(e.title, base?.metaTitle.split(" | ")[0] ?? e.slug);
  return {
    slug: base?.slug ?? e.slug,
    path: coursePath(e.slug, base),
    parent: base?.parent ?? { name: "Programmes", path: "/academy/programmes" },
    metaTitle: pick(d.metaTitle, base?.metaTitle ?? `${name} | Cognicsa Academy`),
    metaDescription: pick(d.metaDescription, base?.metaDescription ?? s(d.summary)),
    eyebrow: pick(d.eyebrow, base?.eyebrow ?? `Cognicsa Academy · ${name}`),
    title: pick(d.headline, base?.title ?? name),
    ...(base?.highlight ? { highlight: base.highlight } : {}),
    intro: pick(d.intro, base?.intro ?? s(d.summary)),
    facts: list(d.facts, pair("label", "value"), base?.facts ?? [s(d.duration) && { label: "Duration", value: s(d.duration) }, d.mode && { label: "Format", value: s(d.mode) }].filter(Boolean) as Programme["facts"]),
    overview: { heading: pick(d.overviewHeading, base?.overview.heading ?? "Overview"), text: pick(d.overviewText, base?.overview.text ?? s(d.summary)) },
    audience: pick(d.audience, base?.audience ?? ""),
    curriculumHeading: pick(d.curriculumHeading, base?.curriculumHeading ?? "What you will learn"),
    modules: list(d.modules, (r) => (s(r.title) && lines(r.items).length ? { title: s(r.title), ...(s(r.when) ? { when: s(r.when) } : {}), items: lines(r.items) } : null), base?.modules ?? []),
    outcomes: list(d.outcomes, (r) => s(r.text) || null, base?.outcomes ?? []),
    faqs: list(d.faqs, pair("q", "a"), base?.faqs ?? []),
    enquiry: base?.enquiry ?? { kind: "general", enquiryType: "Academy & training" },
    enquiryCta: pick(d.enquiryCta, base?.enquiryCta ?? "Enquire about this course"),
    whatsapp: base?.whatsapp ?? { context: "academy", label: "Enquire About Courses" },
    courseMode: base?.courseMode ?? modeOf(d.mode),
    ...(base?.workload ? { workload: base.workload } : {}),
  };
}

/** The CMS form of a built-in service, used by the one-time import so the imported page renders exactly as before. */
export const capabilityToEntry = (c: Capability) => ({
  title: c.title,
  slug: c.slug,
  data: {
    summary: c.short, metaTitle: c.metaTitle, metaDescription: c.metaDescription, heroTitle: c.heroTitle, heroIntro: c.heroIntro,
    offerings: c.offerings.map((o) => ({ ...o })), scenarios: c.scenarios.map((o) => ({ ...o })), deliverables: c.deliverables.map((text) => ({ text })),
    stack: c.stack.map((g) => ({ group: g.group, items: g.items.join("\n") })), faqs: c.faqs.map((f) => ({ ...f })),
  },
});

export const programmeToEntry = (p: Programme) => ({
  title: p.metaTitle.split(" | ")[0].replace(/ in Bengaluru$/, ""),
  slug: p.slug,
  data: {
    category: p.path.startsWith("/academy/workshops/") ? "Technical workshop" : p.slug.startsWith("software-") ? "Software development" : "AI training",
    summary: p.metaDescription, duration: p.facts.find((f) => f.label === "Duration")?.value ?? "", mode: p.courseMode.length > 1 ? "Hybrid" : p.courseMode.includes("Online") ? "Online" : "Offline",
    metaTitle: p.metaTitle, metaDescription: p.metaDescription, eyebrow: p.eyebrow, headline: p.title, intro: p.intro,
    facts: p.facts.map((f) => ({ ...f })), overviewHeading: p.overview.heading, overviewText: p.overview.text, audience: p.audience, curriculumHeading: p.curriculumHeading,
    modules: p.modules.map((m) => ({ title: m.title, when: m.when ?? "", items: m.items.join("\n") })), outcomes: p.outcomes.map((text) => ({ text })), faqs: p.faqs.map((f) => ({ ...f })),
    enquiryCta: p.enquiryCta, fee: "", feeApproved: "no", ctaLabel: p.enquiryCta, ctaHref: p.path,
  },
});
