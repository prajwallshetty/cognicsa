import "server-only";
import { db } from "@/lib/prisma";
import { overlap, tokens, inventory } from "@/lib/seo/inventory";
import { cannibalisation, coverage } from "@/lib/seo/keywords";
import { aggregate, byPage, byQuery, totals, toPath, windows, type Agg } from "./metrics";
import { learningStats, type KindStats } from "./learning";

export type Candidate = {
  kind: string; title: string; path: string | null; reason: string; evidence: Record<string, unknown>;
  basis: "measured" | "third-party" | "ai" | "rule";
  impact: { label: string; estimate: number | null; unit: string; basis: string; note: string };
  /** Numeric size used for ranking (clicks/month ceiling, or a volume proxy). */
  weight: number;
  confidence: "LOW" | "MEDIUM" | "HIGH"; confidenceWhy: string;
  difficulty: "EASY" | "MEDIUM" | "HARD"; risk: "LOW" | "MEDIUM" | "HIGH";
  solution: string; payload?: Record<string, unknown>; requiresApproval: boolean;
  successMetric: { metric: "clicks" | "impressions" | "ctr" | "position" | "conversions"; windowDays: number; scope: { path?: string; query?: string } };
  base: string; floor?: number;
};

const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
const bucket = (p: number) => (p <= 3 ? "1-3" : p <= 10 ? "4-10" : p <= 20 ? "11-20" : "21+");
const level = (x: number, mid: number, high: number): "LOW" | "MEDIUM" | "HIGH" => (x >= high ? "HIGH" : x >= mid ? "MEDIUM" : "LOW");

function adjustConfidence(c: "LOW" | "MEDIUM" | "HIGH", s: KindStats | undefined): { c: "LOW" | "MEDIUM" | "HIGH"; note: string } {
  const order = ["LOW", "MEDIUM", "HIGH"] as const;
  if (!s || s.successRate == null) return { c, note: "" };
  const i = order.indexOf(c);
  if (s.successRate >= 0.5) return { c: order[Math.min(2, i + 1)], note: ` Raised: ${s.improved} of ${s.improved + s.worsened + s.noChange} similar past actions improved.` };
  if (s.successRate <= 0.2) return { c: order[Math.max(0, i - 1)], note: ` Lowered: only ${s.improved} of ${s.improved + s.worsened + s.noChange} similar past actions improved.` };
  return { c, note: "" };
}

export type DetectionReport = { candidates: Candidate[]; skipped: string[]; dataNotes: string[] };

/** Deterministic, data-driven opportunity detection. No LLM is used here, and nothing is invented. */
export async function detect(): Promise<DetectionReport> {
  const skipped: string[] = [], dataNotes: string[] = [];
  const { cur, prev } = windows(28);
  const [curRows, prevRows, pages, stats] = await Promise.all([aggregate(cur), aggregate(prev), inventory(), learningStats()]);
  const out: Candidate[] = [];
  const pageMap = new Map(pages.map((p) => [p.path, p]));
  const hasGsc = curRows.length + prevRows.length > 0;
  const push = (c: Candidate) => { const a = adjustConfidence(c.confidence, stats.get(c.kind)); out.push({ ...c, confidence: a.c, confidenceWhy: c.confidenceWhy + a.note }); };

  if (!hasGsc) skipped.push("Search Console data is missing, so traffic-based opportunities (rising queries, low CTR, declining pages, content depth, content gaps from queries, cannibalisation) were not evaluated.");
  const siteCur = totals(curRows), sitePrev = totals(prevRows);

  // Site's own CTR by position bucket (measured baseline for "what is a normal CTR here").
  const bk = new Map<string, { c: number; i: number; rows: number }>();
  for (const r of [...curRows, ...prevRows]) { const b = bucket(r.position); const x = bk.get(b) ?? { c: 0, i: 0, rows: 0 }; x.c += r.clicks; x.i += r.impressions; x.rows++; bk.set(b, x); }
  const siteCtr = (pos: number) => { const x = bk.get(bucket(pos)); return x && x.i >= 200 && x.rows >= 5 ? x.c / x.i : null; };

  if (hasGsc) {
    const qCur = byQuery(curRows), qPrev = byQuery(prevRows);
    const pCur = byPage(curRows), pPrev = byPage(prevRows);
    const siteTrend = sitePrev.clicks >= 20 ? siteCur.clicks / sitePrev.clicks : null;

    // 1. Rising queries
    for (const [q, c] of qCur) {
      const p = qPrev.get(q)?.impressions ?? 0;
      if (c.impressions >= 20 && c.impressions >= 1.5 * Math.max(p, 5)) {
        const rows = curRows.filter((r) => r.query === q).sort((a, b) => b.impressions - a.impressions);
        const top = rows[0];
        const page = pageMap.get(top.page);
        const cov = page ? overlap(tokens(q), tokens(`${page.title} ${page.text}`)) : 0;
        const ctr = siteCtr(top.position);
        const est = ctr != null ? Math.round((c.impressions - p) * ctr) : null;
        push({
          kind: "growing_query", title: `Rising search demand: “${q}”`, path: top.page,
          reason: `Impressions for “${q}” grew from ${p} to ${c.impressions} over the last 28 days (${p ? `+${Math.round((c.impressions / p - 1) * 100)}%` : "new query"}). Best page: ${top.page} at average position ${top.position.toFixed(1)}.`,
          evidence: { query: q, impressionsNow: c.impressions, impressionsBefore: p, clicksNow: c.clicks, topPage: top.page, position: top.position, pageCoversQuery: Math.round(cov * 100) / 100 },
          basis: "measured",
          impact: { label: est != null ? `up to ~${est} extra clicks/28 days` : "Growing demand (size not estimable)", estimate: est, unit: "clicks/28d", basis: "measured impressions × your own typical CTR at this position", note: "Ceiling, not a forecast." },
          weight: est ?? c.impressions / 10,
          confidence: level(c.impressions, 40, 150), confidenceWhy: `${c.impressions} impressions in the window${p < 5 ? "; the query is new so the trend is uncertain" : ""}.`,
          difficulty: cov >= 0.6 ? "EASY" : "MEDIUM", risk: "LOW",
          solution: cov >= 0.6 ? `The page already addresses this query. Strengthen it: make the query's wording prominent in a heading, add a short direct answer and a FAQ.` : `${page ? `Page ${top.page} only partly addresses this wording.` : "No page addresses this query."} Add a focused section or plan a dedicated article.`,
          payload: { query: q, page: top.page, covered: cov >= 0.6 }, requiresApproval: true,
          successMetric: { metric: "clicks", windowDays: 28, scope: { path: top.page, query: q } }, base: `growing_query:${q}`,
        });
      }
    }

    // 2. High impressions, low CTR
    const perPage = new Map<string, Agg>();
    for (const r of curRows) {
      if (r.impressions < 100 || r.position > 10 || r.position <= 0) continue;
      const ctr = r.clicks / r.impressions, ref = siteCtr(r.position);
      const lowRel = ref != null ? ctr < 0.5 * ref : r.impressions >= 200 && ctr < 0.01;
      if (!lowRel) continue;
      const k = perPage.get(r.page);
      if (!k || r.impressions > k.impressions) perPage.set(r.page, r);
    }
    for (const [path, r] of perPage) {
      const page = pageMap.get(path);
      if (!page) continue;
      const ctr = r.clicks / r.impressions, ref = siteCtr(r.position);
      const est = ref != null ? Math.round(r.impressions * (ref - ctr)) : null;
      push({
        kind: "ctr_fix", title: `Low CTR on “${r.query}” (${path})`, path,
        reason: `“${r.query}” earned ${r.impressions} impressions at position ${r.position.toFixed(1)} but only ${r.clicks} clicks (${pct(ctr)})${ref != null ? `, versus ${pct(ref)} typical on your own pages at positions ${bucket(r.position)}` : " (rule: ≥200 impressions, top-10, CTR under 1%)"}.`,
        evidence: { query: r.query, impressions: r.impressions, clicks: r.clicks, ctr, position: r.position, siteTypicalCtr: ref, title: page.title, description: page.description },
        basis: ref != null ? "measured" : "rule",
        impact: { label: est != null ? `up to ~${est} extra clicks/28 days` : "CTR below a minimum threshold", estimate: est, unit: "clicks/28d", basis: ref != null ? "gap to your own typical CTR at this position" : "fixed threshold (heuristic)", note: "Ceiling if CTR reached your typical level — not a forecast." },
        weight: est ?? r.impressions / 20,
        confidence: level(r.impressions, 200, 600), confidenceWhy: `${r.impressions} impressions in 28 days. CTR is also affected by SERP features and competitors, so a new title may not close the gap.`,
        difficulty: "EASY", risk: "MEDIUM",
        solution: "Test a clearer, more specific title and meta description that match the query wording (the system prepares a variant; you approve it; it runs as a measured experiment with rollback).",
        payload: { path, query: r.query, field: "title" }, requiresApproval: true,
        successMetric: { metric: "ctr", windowDays: 28, scope: { path } }, base: `ctr_fix:${path}`,
      });
    }

    // 3/4. Declining pages & visibility
    for (const [path, p] of pPrev) {
      const c = pCur.get(path) ?? { clicks: 0, impressions: 0, ctr: 0, position: 0 };
      if (!pageMap.has(path)) continue;
      if (p.clicks >= 10 && c.clicks <= 0.8 * p.clicks) {
        const rel = siteTrend ? c.clicks / p.clicks / siteTrend : null;
        const sitewide = siteTrend != null && siteTrend <= 0.85;
        const lost = p.clicks - c.clicks;
        push({
          kind: "declining_page", title: `Clicks falling: ${path}`, path,
          reason: `Clicks fell from ${p.clicks} to ${c.clicks} (${Math.round((c.clicks / p.clicks - 1) * 100)}%) versus the previous 28 days.${sitewide ? ` The whole site also fell ${Math.round((1 - siteTrend!) * 100)}%, so part of this may be seasonal or demand-driven.` : rel != null ? ` Relative to the rest of the site this page performed ${Math.round(rel * 100)}% of expected.` : ""}`,
          evidence: { clicksNow: c.clicks, clicksBefore: p.clicks, impressionsNow: c.impressions, impressionsBefore: p.impressions, positionNow: c.position, positionBefore: p.position, siteTrend },
          basis: "measured",
          impact: { label: `up to ~${lost} clicks/28 days recoverable`, estimate: lost, unit: "clicks/28d", basis: "measured clicks lost", note: "Not all of the loss may be recoverable." },
          weight: lost * (sitewide ? 0.5 : 1),
          confidence: sitewide ? "LOW" : level(p.clicks, 25, 60), confidenceWhy: sitewide ? "Site-wide decline: cause unclear." : `${p.clicks} clicks in the earlier window.`,
          difficulty: "MEDIUM", risk: "MEDIUM",
          solution: path.startsWith("/blog/") ? "Review the article against the queries it lost and refresh it (the system prepares a revised draft for your approval; rollback is available)." : "Review the page against the queries it lost (see the evidence) and improve copy, structure, FAQs and internal links. This page is built in code, so changes are implemented manually.",
          payload: { path }, requiresApproval: true,
          successMetric: { metric: "clicks", windowDays: 28, scope: { path } }, base: `declining_page:${path}`,
        });
      } else if (p.impressions >= 100 && (c.impressions <= 0.75 * p.impressions || (c.impressions >= 50 && c.position - p.position >= 3))) {
        push({
          kind: "declining_visibility", title: `Search visibility dropping: ${path}`, path,
          reason: `Impressions went from ${p.impressions} to ${c.impressions}; average position from ${p.position.toFixed(1)} to ${c.position.toFixed(1)}.`,
          evidence: { impressionsNow: c.impressions, impressionsBefore: p.impressions, positionNow: c.position, positionBefore: p.position },
          basis: "measured",
          impact: { label: `${p.impressions - c.impressions} fewer impressions/28 days`, estimate: Math.round((p.impressions - c.impressions) * (siteCtr(c.position || p.position) ?? 0.02)), unit: "clicks/28d", basis: "impressions lost × typical CTR", note: "Indicative only." },
          weight: (p.impressions - c.impressions) / 20,
          confidence: level(p.impressions, 200, 600), confidenceWhy: "Impressions and position are measured but fluctuate naturally.",
          difficulty: "MEDIUM", risk: "MEDIUM",
          solution: "Check whether competing pages or new SERP features took the space; update the page's content depth and internal links.",
          payload: { path }, requiresApproval: true,
          successMetric: { metric: "impressions", windowDays: 28, scope: { path } }, base: `declining_visibility:${path}`,
        });
      }
    }

    // 5. Pages ranking for queries they do not comprehensively cover
    const depth = new Map<string, Agg[]>();
    for (const r of curRows) {
      const page = pageMap.get(r.page);
      if (!page || r.impressions < 30) continue;
      const qt = tokens(r.query);
      if (qt.length < 2) continue;
      if (overlap(qt, tokens(`${page.title} ${page.description} ${page.text}`)) < 0.6) (depth.get(r.page) ?? depth.set(r.page, []).get(r.page)!).push(r);
    }
    for (const [path, rows] of depth) {
      rows.sort((a, b) => b.impressions - a.impressions);
      const impr = rows.reduce((a, r) => a + r.impressions, 0);
      push({
        kind: "content_depth", title: `${path} ranks for queries it doesn't fully answer`, path,
        reason: `${rows.length} search quer${rows.length > 1 ? "ies" : "y"} send impressions to this page, but the page text does not contain most of their words: ${rows.slice(0, 4).map((r) => `“${r.query}” (${r.impressions})`).join(", ")}.`,
        evidence: { queries: rows.slice(0, 8).map((r) => ({ query: r.query, impressions: r.impressions, clicks: r.clicks, position: r.position })) },
        basis: "measured",
        impact: { label: `${impr} impressions/28 days to better serve`, estimate: null, unit: "impressions", basis: "measured impressions", note: "Click impact depends on ranking improvement." },
        weight: impr / 15,
        confidence: level(impr, 80, 300), confidenceWhy: "Word-overlap check between queries and the page text (a rule, not a ranking factor guarantee).",
        difficulty: "MEDIUM", risk: "LOW",
        solution: "Add a section, FAQ or examples that answer these queries in the page's own words, without keyword stuffing.",
        payload: { path, queries: rows.slice(0, 8).map((r) => r.query) }, requiresApproval: true,
        successMetric: { metric: "clicks", windowDays: 28, scope: { path } }, base: `content_depth:${path}`,
      });
    }

    // 6. Content gaps from real queries
    const seen = new Set<string>();
    for (const [q, c] of qCur) {
      if (c.impressions < 20) continue;
      const qt = tokens(q);
      if (qt.length < 2) continue;
      let best = 0;
      for (const p of pages) best = Math.max(best, overlap(qt, tokens(`${p.title} ${p.description} ${p.text}`)));
      if (best >= 0.5 || seen.has(q)) continue;
      seen.add(q);
      push({
        kind: "content_gap", title: `No page covers “${q}”`, path: null,
        reason: `The site gets ${c.impressions} impressions (${c.clicks} clicks) for “${q}”, but no page contains most of its words (best overlap ${Math.round(best * 100)}%).`,
        evidence: { query: q, impressions: c.impressions, clicks: c.clicks, position: c.position, bestOverlap: best },
        basis: "measured",
        impact: { label: `${c.impressions} impressions/28 days to capture`, estimate: null, unit: "impressions", basis: "measured impressions", note: "Not a forecast." },
        weight: c.impressions / 12,
        confidence: level(c.impressions, 40, 150), confidenceWhy: "Query demand is measured; whether it suits the website still needs your judgement.",
        difficulty: "MEDIUM", risk: "LOW",
        solution: "Plan a focused article (or add a section to the most relevant page) that answers this query.",
        payload: { query: q }, requiresApproval: true,
        successMetric: { metric: "impressions", windowDays: 28, scope: { query: q } }, base: `content_gap:${q}`,
      });
    }

    // 7. Cannibalisation (Search Console)
    const can = await cannibalisation();
    for (const it of can.items.filter((i) => i.kind === "search-console").slice(0, 10)) {
      const pcs = it.pages.map(toPath);
      push({
        kind: "cannibalisation", title: `Pages competing for “${it.label}”`, path: pcs[0],
        reason: `${pcs.length} pages receive impressions for the same query: ${it.detail}.`,
        evidence: { query: it.label, pages: pcs, detail: it.detail }, basis: "measured",
        impact: { label: "Consolidating authority may help rankings", estimate: null, unit: "", basis: "measured overlap", note: "No click estimate available." },
        weight: 30, confidence: "LOW", confidenceWhy: "Overlap is measured, but the right fix (differentiate vs merge) depends on intent.",
        difficulty: "HARD", risk: "HIGH",
        solution: "Pick one primary page for this query. Differentiate the others (different intent/wording) or consolidate. Do NOT add redirects or canonicals without review — those are human-only changes.",
        payload: { pages: pcs, query: it.label }, requiresApproval: true,
        successMetric: { metric: "clicks", windowDays: 28, scope: { query: it.label } }, base: `cannibalisation:${it.label}`,
      });
    }
  }

  // 8. Keyword-database gaps (scored; uses third-party volume only when a provider supplied it)
  const cov = await coverage();
  const kwRows = await db().keyword.findMany({ where: { status: "NEW", needsVerification: false, term: { in: cov.filter((c) => c.status === "gap").map((c) => c.term) } }, orderBy: [{ score: "desc" }], take: 6 });
  for (const k of kwRows) {
    push({
      kind: "content_gap", title: `Keyword with no coverage: “${k.term}”`, path: null,
      reason: `Tracked keyword “${k.term}”${k.cluster ? ` (cluster: ${k.cluster})` : ""} has no matching page on the site.${k.volume != null ? ` ${k.metricsSource ?? "Provider"} reports ~${k.volume} searches/month (third-party estimate).` : " No search-volume data is available."}`,
      evidence: { keyword: k.term, intent: k.intent, volume: k.volume, difficulty: k.difficulty, score: k.score, query: k.term }, basis: k.volume != null ? "third-party" : "ai",
      impact: { label: k.volume != null ? `~${k.volume} searches/month (third-party estimate)` : "Unknown demand", estimate: null, unit: "", basis: k.volume != null ? "third-party estimate" : "none", note: "Estimates come from a data provider, not from your site." },
      weight: k.volume != null ? k.volume / 40 : 8,
      confidence: k.volume != null ? "MEDIUM" : "LOW", confidenceWhy: k.volume != null ? "Provider estimate; not measured on your site." : "Keyword came from AI suggestion; demand unverified.",
      difficulty: "MEDIUM", risk: "LOW",
      solution: "Plan an article or page for this keyword.", payload: { query: k.term, keywordId: k.id }, requiresApproval: true,
      successMetric: { metric: "impressions", windowDays: 28, scope: { query: k.term } }, base: `content_gap:${k.term}`,
    });
  }

  // 9. Internal linking
  const pend = await db().linkSuggestion.groupBy({ by: ["toPath"], where: { status: "PENDING" }, _count: true });
  for (const g of pend) {
    push({
      kind: "apply_links", title: `${g._count} internal link${g._count > 1 ? "s" : ""} ready for ${g.toPath}`, path: g.toPath,
      reason: `${g._count} contextual link suggestion(s) point to this page, with anchor text that already appears naturally in the source page.`,
      evidence: { count: g._count }, basis: "rule",
      impact: { label: "Better discovery and link equity for the target page", estimate: null, unit: "", basis: "rule", note: "Effect is usually small and slow." },
      weight: g._count * 3, confidence: "MEDIUM", confidenceWhy: "Anchors are verified to exist in the source text.",
      difficulty: "EASY", risk: "LOW", solution: "Approve the pending suggestions (review each anchor in Internal links first if you prefer).",
      payload: { toPath: g.toPath }, requiresApproval: true,
      successMetric: { metric: "impressions", windowDays: 28, scope: { path: g.toPath } }, base: `apply_links:${g.toPath}`,
    });
  }

  // 10. Technical health (latest audit)
  const run = await db().auditRun.findFirst({ where: { status: "DONE" }, orderBy: { startedAt: "desc" } });
  if (!run) skipped.push("No completed site crawl, so technical problems were not evaluated. Run a site audit.");
  else {
    const issues = await db().auditIssue.findMany({ where: { runId: run.id, severity: { in: ["CRITICAL", "HIGH"] } } });
    const groups = new Map<string, typeof issues>();
    for (const i of issues) (groups.get(i.code) ?? groups.set(i.code, []).get(i.code)!).push(i);
    for (const [code, list] of groups) {
      const sev = list.some((l) => l.severity === "CRITICAL") ? "CRITICAL" : "HIGH";
      push({
        kind: "technical", title: `${code.replace(/_/g, " ").toLowerCase()} on ${list.length} URL${list.length > 1 ? "s" : ""}`, path: toPath(list[0].url),
        reason: `${list[0].message}${list.length > 1 ? ` (and ${list.length - 1} more)` : ""}`,
        evidence: { code, severity: sev, urls: list.slice(0, 10).map((l) => l.url), auditRun: run.id }, basis: "measured",
        impact: { label: sev === "CRITICAL" ? "Can block crawling or indexing" : "Can hurt crawling or snippets", estimate: null, unit: "", basis: "crawl result", note: "" },
        weight: sev === "CRITICAL" ? 200 : 40, confidence: "HIGH", confidenceWhy: "Observed directly by the crawler.",
        difficulty: "MEDIUM", risk: "HIGH", solution: list[0].recommendation, payload: { code, urls: list.slice(0, 20).map((l) => l.url) }, requiresApproval: true,
        successMetric: { metric: "impressions", windowDays: 28, scope: { path: toPath(list[0].url) } }, base: `technical:${code}`, floor: sev === "CRITICAL" ? 85 : 55,
      });
    }
    const orphans = await db().auditIssue.findMany({ where: { runId: run.id, code: "ORPHAN_PAGE" } });
    for (const o of orphans.slice(0, 8)) {
      const p = toPath(o.url);
      push({
        kind: "missing_links", title: `No internal links point to ${p}`, path: p, reason: o.message, evidence: { url: o.url }, basis: "measured",
        impact: { label: "Orphan pages are harder to discover and rank", estimate: null, unit: "", basis: "crawl result", note: "" },
        weight: 10, confidence: "HIGH", confidenceWhy: "Observed by the crawler.", difficulty: "EASY", risk: "LOW",
        solution: "Generate link suggestions that point to this page, then approve the relevant ones.", payload: { toPath: p }, requiresApproval: true,
        successMetric: { metric: "impressions", windowDays: 28, scope: { path: p } }, base: `missing_links:${p}`,
      });
    }
  }

  // 11. Organic traffic but few enquiries
  const ga = await db().ga4Page.findMany({ where: { date: { gte: cur.from, lt: cur.to } } });
  if (ga.length) {
    const agg = new Map<string, { s: number; o: number; k: number }>();
    for (const g of ga) { const p = toPath(g.page); const x = agg.get(p) ?? { s: 0, o: 0, k: 0 }; x.s += g.sessions; x.o += g.organicSessions; x.k += g.keyEvents; agg.set(p, x); }
    const tot = [...agg.values()].reduce((a, x) => ({ o: a.o + x.o, k: a.k + x.k }), { o: 0, k: 0 });
    const siteRate = tot.o ? tot.k / tot.o : 0;
    for (const [p, x] of agg) {
      if (!pageMap.has(p) || x.o < 50) continue;
      const rate = x.k / x.o;
      if (siteRate > 0 && rate < 0.5 * siteRate) push({
        kind: "low_conversion", title: `Organic visitors but few enquiries: ${p}`, path: p,
        reason: `${x.o} organic sessions produced ${x.k} key events (${pct(rate)}) versus ${pct(siteRate)} across the site (GA4, last 28 days).`,
        evidence: { organicSessions: x.o, keyEvents: x.k, rate, siteRate, source: "GA4" }, basis: "measured",
        impact: { label: `~${Math.round(x.o * (siteRate - rate))} more key events/28 days if it matched the site average`, estimate: Math.round(x.o * (siteRate - rate)), unit: "events/28d", basis: "GA4 conversion rate gap", note: "Key events are whatever you configured in GA4 — check they represent enquiries." },
        weight: x.o * (siteRate - rate) * 5, confidence: level(x.o, 100, 400), confidenceWhy: "GA4 sessions and key events are measured; small numbers are noisy.",
        difficulty: "MEDIUM", risk: "MEDIUM", solution: "Review the page's calls to action, form placement, WhatsApp/counselling links and above-the-fold clarity. Consider a CTA experiment.",
        payload: { path: p }, requiresApproval: true, successMetric: { metric: "conversions", windowDays: 28, scope: { path: p } }, base: `low_conversion:${p}`,
      });
    }
  } else if (hasGsc) {
    const leads = await db().lead.findMany({ where: { createdAt: { gte: cur.from } } });
    if (leads.length) {
      const pc = byPage(curRows);
      const counts = new Map<string, number>();
      for (const l of leads) counts.set(l.page ?? "", (counts.get(l.page ?? "") ?? 0) + 1);
      for (const [p, t] of pc) {
        if (!pageMap.has(p) || t.clicks < 50 || (counts.get(p) ?? 0) > 0) continue;
        push({
          kind: "low_conversion", title: `Organic clicks but no recorded enquiries: ${p}`, path: p,
          reason: `${t.clicks} organic clicks in 28 days, but no enquiry form submissions were recorded from this page (while the site recorded ${leads.length} in total).`,
          evidence: { clicks: t.clicks, enquiriesFromPage: 0, enquiriesSite: leads.length, source: "enquiry records" }, basis: "measured",
          impact: { label: "Unknown (no baseline rate)", estimate: null, unit: "", basis: "enquiry records", note: "Connect GA4 for a conversion-rate comparison." },
          weight: t.clicks / 5, confidence: "LOW", confidenceWhy: "Enquiries from other entry points (WhatsApp, phone) are not recorded.",
          difficulty: "MEDIUM", risk: "MEDIUM", solution: "Check the page's calls to action and enquiry/WhatsApp placement.",
          payload: { path: p }, requiresApproval: true, successMetric: { metric: "conversions", windowDays: 28, scope: { path: p } }, base: `low_conversion:${p}`,
        });
      }
    } else dataNotes.push("No enquiry records or GA4 page data yet, so conversion opportunities were not evaluated.");
  }

  return { candidates: out, skipped, dataNotes };
}
