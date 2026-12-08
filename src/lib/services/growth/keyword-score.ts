import "server-only";
import { db } from "@/lib/prisma";
import { inventory, overlap, tokens } from "@/lib/seo/inventory";
import { coverage } from "@/lib/seo/keywords";
import { aggregate, byQuery, windows } from "./metrics";

export type Source = "measured" | "third-party" | "ai" | "rule" | "assumption";
export type Component = { name: string; value: number; weight: number; source: Source; detail: string };
export type ScoreDetail = { components: Component[]; completeness: number; measuredShare: number };

const INTENT: Record<string, number> = { transactional: 1, commercial: 0.85, informational: 0.45, navigational: 0.15 };
const W = { relevance: 0.2, demand: 0.2, intent: 0.1, business: 0.1, ranking: 0.15, competition: 0.1, coverage: 0.15 };

/**
 * Opportunity score 0–100. Each component carries its provenance (measured on this site, third-party provider
 * estimate, AI classification, site-content rule, or an explicit assumption). Components without data are omitted
 * and the remaining weights are renormalised — missing data is never filled with guesses.
 */
export async function scoreKeywords(log: (m: string) => void = () => {}) {
  const [kws, pages, cov] = await Promise.all([db().keyword.findMany({ where: { status: { notIn: ["IGNORED", "ARCHIVED"] } }, take: 1000 }), inventory(), coverage()]);
  const { cur } = windows(28);
  const rows = await aggregate(cur);
  const hasGsc = rows.length > 0;
  const q = byQuery(rows);
  const covBy = new Map(cov.map((c) => [c.term, c]));
  const heads = pages.filter((p) => p.type !== "core").map((p) => tokens(`${p.title} ${p.description}`));
  let n = 0;
  for (const k of kws) {
    const kt = tokens(k.term);
    const comps: Component[] = [];
    const rel = Math.max(0, ...heads.map((h) => overlap(kt, h)));
    comps.push({ name: "Relevance to website topics", value: Math.min(1, rel * 1.5), weight: W.relevance, source: "rule", detail: `${Math.round(rel * 100)}% word overlap with the closest page or article title` });
    const m = q.get(k.term);
    if (m && m.impressions > 0) {
      comps.push({ name: "Search demand (your impressions)", value: Math.min(1, Math.log10(1 + m.impressions) / 3), weight: W.demand, source: "measured", detail: `${m.impressions} impressions, ${m.clicks} clicks in 28 days (Search Console)` });
      const pos = m.position;
      comps.push({ name: "Ranking opportunity", value: pos <= 3 ? 0.2 : pos <= 10 ? 0.6 : pos <= 30 ? 1 : 0.5, weight: W.ranking, source: "measured", detail: `average position ${pos.toFixed(1)}${pos > 10 && pos <= 30 ? " — within striking distance" : ""}` });
    } else if (k.volume != null) {
      comps.push({ name: "Search demand (provider estimate)", value: Math.min(1, Math.log10(1 + k.volume) / 4), weight: W.demand, source: "third-party", detail: `~${k.volume} searches/month per ${k.metricsSource ?? "data provider"} (estimate, not measured on your site)` });
      if (hasGsc) comps.push({ name: "Ranking opportunity", value: 0.5, weight: W.ranking, source: "measured", detail: "no impressions for this keyword in 28 days — not ranking yet" });
    }
    if (k.intent && INTENT[k.intent] != null) {
      comps.push({ name: "Search intent", value: INTENT[k.intent], weight: W.intent, source: "ai", detail: `${k.intent} (AI-classified)` });
      comps.push({ name: "Conversion potential", value: INTENT[k.intent], weight: W.business, source: "assumption", detail: "Assumes commercial/transactional intent is closer to an enquiry than informational intent" });
    }
    if (k.difficulty != null) comps.push({ name: "Competition", value: Math.max(0, 1 - k.difficulty / 100), weight: W.competition, source: "third-party", detail: `difficulty ${k.difficulty}/100 per ${k.metricsSource ?? "data provider"} (estimate)` });
    const c = covBy.get(k.term);
    if (c) comps.push({ name: "Coverage gap", value: c.status === "gap" ? 1 : c.status === "partial" ? 0.6 : 0.2, weight: W.coverage, source: "rule", detail: c.status === "covered" ? `already covered by ${c.page}` : c.status === "partial" ? `partly covered by ${c.page}` : "no existing page covers it" });
    const wsum = comps.reduce((a, x) => a + x.weight, 0);
    const score = wsum ? Math.round((comps.reduce((a, x) => a + x.value * x.weight, 0) / wsum) * 100) : 0;
    const total = Object.values(W).reduce((a, b) => a + b, 0);
    const detail: ScoreDetail = { components: comps, completeness: Math.round((wsum / total) * 100), measuredShare: wsum ? Math.round((comps.filter((x) => x.source === "measured" || x.source === "third-party").reduce((a, x) => a + x.weight, 0) / wsum) * 100) : 0 };
    await db().keyword.update({ where: { id: k.id }, data: { score, scoreDetail: detail as never, scoredAt: new Date() } });
    n++;
  }
  log(`Scored ${n} keywords`);
  return n;
}
