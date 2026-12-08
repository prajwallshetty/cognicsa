import "server-only";
import { db } from "@/lib/prisma";
import { llmJson } from "@/lib/integrations/ai/run";
import { claimIssues } from "./keyword-rules";
import { clicheHits, fleschEase, headingProblems, repetitionRatio, statClaims } from "./content-rules";

export type DraftShape = {
  title: string;
  metaTitle?: string;
  description: string;
  intro: string;
  sections: { h: string; body: (string | { list: string[] } | { code: string; lang?: string } | { note: string })[] }[];
  faqs?: { q: string; a: string }[];
  targetKeyword?: string | null;
};

export type QualityReport = { score: number; passed: boolean; checks: { name: string; ok: boolean; note?: string }[]; llm?: { score: number; issues: string[] } | null; sourced: boolean };

const flatText = (d: DraftShape) =>
  [d.intro, ...d.sections.flatMap((s) => [s.h, ...s.body.map((b) => (typeof b === "string" ? b : "list" in b ? b.list.join(". ") : "note" in b ? b.note : ""))])].join("\n");

const BANNED = [/guarantee[ds]?\b/i, /100\s*%\s*placement/i, /assured (job|placement)/i, /best (ai )?course in/i, /top[- ]rated/i, /number one|#1\b/i];

/** Deterministic checks first (cheap, explainable), then an optional model-based audit. */
export async function checkQuality(d: DraftShape, opts: { sourced: boolean; existingTitles: string[]; useLlm?: boolean }): Promise<QualityReport> {
  const text = flatText(d);
  const words = text.split(/\s+/).filter(Boolean).length;
  const kw = d.targetKeyword?.toLowerCase();
  const checks: QualityReport["checks"] = [
    { name: "Length ≥ 500 words", ok: words >= 500, note: `${words} words` },
    { name: "At least 4 sections", ok: d.sections.length >= 4, note: `${d.sections.length} sections` },
    { name: "SEO title ≤ 65 characters", ok: (d.metaTitle ?? d.title).length <= 65, note: `${(d.metaTitle ?? d.title).length} characters` },
    { name: "Meta description 100–160 characters", ok: d.description.length >= 100 && d.description.length <= 160, note: `${d.description.length} characters` },
    { name: "At least 2 FAQs", ok: (d.faqs?.length ?? 0) >= 2, note: `${d.faqs?.length ?? 0} FAQs` },
    { name: "No unsupported promises (guarantees, rankings)", ok: !BANNED.some((r) => r.test(text) || r.test(d.description)), note: BANNED.filter((r) => r.test(text)).map(String).join(" ") || undefined },
    { name: "Unique title", ok: !opts.existingTitles.some((t) => t.toLowerCase() === d.title.toLowerCase()) },
    { name: "Target keyword in title or intro", ok: !kw || `${d.title} ${d.intro}`.toLowerCase().includes(kw), note: kw },
    { name: "Keyword not stuffed (≤ 1.5% density)", ok: !kw || (text.toLowerCase().split(kw).length - 1) / Math.max(words, 1) <= 0.015 },
    { name: "Statistics are sourced", ok: opts.sourced || !/\b\d{2,}\s*(%|percent|crore|lakh|million|billion)/i.test(text), note: opts.sourced ? undefined : "Contains figures but no sources were collected — verify or remove." },
    { name: "Web sources collected", ok: opts.sourced, note: opts.sourced ? undefined : "No research provider connected: all claims need human verification." },
    { name: "No unverified business claims (free internship, VTU approval, guaranteed placement, hiring partners, certifications)", ok: claimIssues(`${text} ${d.description} ${d.title}`).length === 0, note: claimIssues(`${text} ${d.description} ${d.title}`).join("; ") || undefined },
    { name: "Heading structure is clean", ok: headingProblems(d.sections.map((s) => s.h)).length === 0, note: headingProblems(d.sections.map((s) => s.h)).join("; ") || undefined },
    { name: "Readable (Flesch reading ease ≥ 35)", ok: (fleschEase(text) ?? 100) >= 35, note: fleschEase(text) == null ? undefined : `Flesch ${fleschEase(text)}` },
    { name: "No templated or repetitive AI phrasing", ok: clicheHits(text) === 0 && repetitionRatio(text) < 0.25, note: `${clicheHits(text)} cliché(s), ${Math.round(repetitionRatio(text) * 100)}% repeated sentence openers` },
    { name: "Statistics needing human verification", ok: statClaims(text).length === 0 || opts.sourced, note: statClaims(text).length ? `Verify: ${statClaims(text).join(" | ")}` : undefined },
  ];
  let llm: QualityReport["llm"] = null;
  if (opts.useLlm !== false) {
    try {
      llm = await llmJson<{ score: number; issues: string[] }>(
        "audit",
        `Review this article for the blog of Cognicsa, a technology company that also runs AI and software training. Judge factual accuracy risks, clarity, originality, helpfulness, and any unsupported claims. Be strict.
Return JSON: {"score": 0-100, "issues": ["short, specific problems"]}

TITLE: ${d.title}
${text.slice(0, 9000)}`,
        { purpose: "quality_audit" },
      );
    } catch {
      llm = null; // audit model unavailable: deterministic checks still apply
    }
  }
  const det = Math.round((checks.filter((c) => c.ok).length / checks.length) * 100);
  const score = llm ? Math.round(det * 0.6 + Math.max(0, Math.min(100, llm.score)) * 0.4) : det;
  return { score, passed: score >= 70 && checks.slice(5, 6).every((c) => c.ok) && checks.filter((c) => c.name.startsWith("No unverified business claims")).every((c) => c.ok), checks, llm, sourced: opts.sourced };
}

export async function existingTitles() {
  const rows = await db().article.findMany({ select: { title: true } });
  return rows.map((r) => r.title);
}
