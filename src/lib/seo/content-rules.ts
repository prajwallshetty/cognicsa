/** Deterministic content-quality rules (no I/O, unit-tested). They complement, never replace, human review. */

const CLICHES = [/in today'?s (fast[- ]paced|digital|ever[- ]changing) (world|landscape|era)/i, /\bdelve\b/i, /\bunlock the (power|potential)\b/i, /\bgame[- ]changer\b/i, /\bin the realm of\b/i, /\bit'?s important to note\b/i, /\bnavigate the (complex|ever)/i, /\btapestry\b/i, /\bseamless(ly)?\b.*\bleverag/i, /\bin conclusion\b/i, /\bembark on\b/i];

export const clicheHits = (text: string) => CLICHES.filter((r) => r.test(text)).length;

const sentences = (t: string) => t.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter((s) => s.split(/\s+/).length >= 3);

/** Share of sentences whose first four words repeat elsewhere: a cheap signal of templated, repetitive text. */
export function repetitionRatio(text: string): number {
  const s = sentences(text);
  if (s.length < 8) return 0;
  const seen = new Map<string, number>();
  for (const x of s) { const k = x.toLowerCase().split(/\s+/).slice(0, 4).join(" "); seen.set(k, (seen.get(k) ?? 0) + 1); }
  let rep = 0;
  for (const n of seen.values()) if (n > 1) rep += n;
  return rep / s.length;
}

const syllables = (w: string) => Math.max(1, (w.toLowerCase().replace(/e$/, "").match(/[aeiouy]+/g) ?? []).length);

/** Flesch reading ease (higher = easier). Technical writing at 40–60 is normal. */
export function fleschEase(text: string): number | null {
  const s = sentences(text), words = text.split(/\s+/).filter(Boolean);
  if (s.length < 3 || words.length < 50) return null;
  const syl = words.reduce((a, w) => a + syllables(w.replace(/[^a-z]/gi, "")), 0);
  return Math.round(206.835 - 1.015 * (words.length / s.length) - 84.6 * (syl / words.length));
}

/** Heading hierarchy for generated drafts: sections need non-empty, distinct headings and none may be absurdly long. */
export function headingProblems(headings: string[]): string[] {
  const out: string[] = [];
  if (headings.some((h) => !h.trim())) out.push("a section has no heading");
  if (new Set(headings.map((h) => h.trim().toLowerCase())).size !== headings.length) out.push("two sections share the same heading");
  if (headings.some((h) => h.length > 90)) out.push("a heading is longer than 90 characters");
  return out;
}

/** Figures that look like statistics. Without a collected source they are flagged for human verification. */
export const statClaims = (text: string) => [...text.matchAll(/[^.]*\b\d[\d,.]*\s*(%|percent|crore|lakh|million|billion|times)\b[^.]*\./gi)].map((m) => m[0].trim().slice(0, 140)).slice(0, 5);
