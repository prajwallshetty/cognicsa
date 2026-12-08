import "server-only";
import { db } from "@/lib/prisma";
import { llmJson } from "@/lib/integrations/ai/run";
import { categories } from "@/lib/blog/types";
import { offerings } from "./catalogue";
import { inventory, overlap, overlapSets, tokens } from "./inventory";
import { fetchKeywordMetrics } from "./providers";
import { tavilySearch } from "@/lib/integrations/ai/research";
import { getSecret } from "@/lib/credentials";
import { canonKey, normTerm } from "./keyword-rules";
import { strategyGuardrails } from "./strategy";
import { claimReason, studentKeywords } from "./student-keywords";

type Expanded = { term: string; intent?: string; cluster?: string }[];

const norm = normTerm;

/** Flags phrases that imply an unconfirmed offering, whatever route they arrived by. */
const claim = (term: string) => ({ needsVerification: claimReason(term) !== null, verificationNote: claimReason(term) });

/**
 * Imports the student keyword set into the existing keyword table. Safe to re-run: new terms are added, and for
 * terms already tracked only empty fields are filled (status, metrics and verification decisions are kept).
 */
export async function importStudentKeywords() {
  const rows = studentKeywords();
  const have = new Map((await db().keyword.findMany({ where: { term: { in: rows.map((r) => r.term) } } })).map((k) => [k.term, k]));
  const fresh = rows.filter((r) => !have.has(r.term));
  const { count } = await db().keyword.createMany({ data: fresh, skipDuplicates: true });
  let updated = 0;
  for (const r of rows) {
    const k = have.get(r.term);
    if (!k || k.category) continue;
    const flag = r.needsVerification && !k.verifiedAt;
    await db().keyword.update({
      where: { id: k.id },
      data: { category: r.category, cluster: k.cluster ?? r.cluster, intent: k.intent ?? r.intent, priority: k.priority ?? r.priority, role: k.role ?? r.role, location: r.location, source: r.source, targetPath: k.targetPath ?? r.targetPath, needsVerification: flag, verificationNote: flag ? r.verificationNote : k.verificationNote },
    });
    updated++;
  }
  let flaggedOlder = 0;
  // Keywords tracked before this import can imply the same claims. Flag them unless someone has already decided.
  for (const k of await db().keyword.findMany({ where: { needsVerification: false, verifiedAt: null }, select: { id: true, term: true } })) {
    if (!claimReason(k.term)) continue;
    await db().keyword.update({ where: { id: k.id }, data: claim(k.term) });
    flaggedOlder++;
  }
  const enriched = await enrichWithMetrics(rows.map((r) => r.term)).catch(() => 0);
  return { added: count, updated, unchanged: rows.length - count - updated, flagged: rows.filter((r) => r.needsVerification).length, flaggedOlder, enriched };
}

export async function addSeeds(terms: string[]) {
  let n = 0;
  for (const raw of terms) {
    const term = norm(raw);
    if (term.length < 3) continue;
    await db().keyword.upsert({ where: { term }, create: { term, isSeed: true, ...claim(term) }, update: { isSeed: true } });
    n++;
  }
  return n;
}

/** Attaches volume/difficulty from the connected provider to stored keywords. Does nothing (and invents nothing) without one. */
export async function enrichWithMetrics(terms: string[]) {
  const m = await fetchKeywordMetrics(terms);
  for (const [term, v] of m) {
    await db().keyword.updateMany({ where: { term: norm(term) }, data: { volume: v.volume, difficulty: v.difficulty, cpc: v.cpc, competition: v.competition, metricsSource: "DataForSEO" } });
  }
  return m.size;
}

/** Discovers related keywords for the seeds and classifies each by search intent and topical cluster. */
export async function discoverKeywords(seedTerms?: string[]) {
  const seeds = seedTerms ?? (await db().keyword.findMany({ where: { isSeed: true, needsVerification: false }, take: 25 })).map((k) => k.term);
  if (!seeds.length) throw new Error("Add at least one seed keyword first.");
  const existing = (await db().keyword.findMany({ select: { term: true }, take: 300 })).map((k) => k.term);
  // Tavily gives current web context for a few seeds (basic depth, cached, quota-checked). It is evidence about topics people
  // discuss, never search-volume data.
  let research = "";
  if (await getSecret("tavily")) {
    for (const seed of seeds.slice(0, 2)) {
      try {
        const r = await tavilySearch(`${seed} common questions and related topics`, { max: 4, module: "keywords", depth: "basic" });
        research += r.sources.map((x) => `- ${x.title}: ${x.snippet.slice(0, 160)}`).join("\n") + "\n";
      } catch { /* research is optional context; quota or provider problems must not block discovery */ }
    }
  }
  const res = await llmJson<{ keywords: Expanded }>(
    "research",
    `You are an SEO researcher for Cognicsa (cognicsa.com), a Bengaluru technology and engineering company offering AI and software engineering services, embedded systems and IoT, industrial automation and digital transformation, plus Cognicsa Academy training programmes and workshops.
Seed keywords: ${JSON.stringify(seeds)}
Already tracked (do not repeat): ${JSON.stringify(existing.slice(0, 150))}
Suggest up to 40 related search queries real people in India might type (service, training, comparison, how-to, career and local-intent queries). Prefer specific, natural phrases. Do NOT estimate search volume or difficulty. ${strategyGuardrails.join(" ")}
${research ? `Web research context (topics only, not demand data):\n${research.slice(0, 2500)}\n` : ""}Return JSON: {"keywords":[{"term":"...","intent":"informational|commercial|transactional|navigational","cluster":"short topical cluster name"}]}`,
    { purpose: "keyword_discovery" },
  );
  let added = 0;
  const fresh: string[] = [];
  for (const k of res.keywords ?? []) {
    const term = norm(k.term ?? "");
    if (term.length < 3) continue;
    const exists = await db().keyword.findUnique({ where: { term } });
    if (exists) continue;
    // A differently worded duplicate of a tracked keyword is not added.
    if ((await db().keyword.findMany({ select: { term: true }, take: 3000 })).some((x) => canonKey(x.term) === canonKey(term))) continue;
    await db().keyword.create({ data: { term, intent: k.intent ?? null, cluster: k.cluster ?? null, source: "ai", researchedAt: new Date(), ...claim(term) } });
    fresh.push(term);
    added++;
  }
  const enriched = fresh.length ? await enrichWithMetrics(fresh).catch(() => 0) : 0;
  return { added, enriched };
}

/** Assigns intent + cluster to keywords that lack them. */
export async function clusterKeywords() {
  const rows = await db().keyword.findMany({ where: { OR: [{ cluster: null }, { intent: null }] }, take: 150 });
  if (!rows.length) return 0;
  const res = await llmJson<{ keywords: { term: string; intent: string; cluster: string }[] }>(
    "research",
    `Classify these keywords for Cognicsa, a technology company (AI and software engineering services, embedded systems, automation) that also runs AI and software training. For each give search intent (informational|commercial|transactional|navigational) and a short cluster name; reuse cluster names where topics match.
Keywords: ${JSON.stringify(rows.map((r) => r.term))}
Return JSON: {"keywords":[{"term":"...","intent":"...","cluster":"..."}]}`,
    { purpose: "keyword_clustering" },
  );
  let n = 0;
  for (const k of res.keywords ?? []) {
    const r = await db().keyword.updateMany({ where: { term: norm(k.term) }, data: { intent: k.intent, cluster: k.cluster } });
    n += r.count;
  }
  return n;
}

export type Coverage = { term: string; status: "covered" | "partial" | "gap"; page: string | null; score: number };

/** Deterministic coverage analysis: how well do existing page titles, descriptions and copy address each keyword? */
export async function coverage(inv?: Awaited<ReturnType<typeof inventory>>): Promise<Coverage[]> {
  const [kws, pages] = await Promise.all([db().keyword.findMany({ where: { status: { notIn: ["IGNORED", "ARCHIVED"] } }, orderBy: { createdAt: "desc" }, take: 500 }), inv ?? inventory()]);
  const idx = pages.map((p) => ({ p, head: new Set(tokens(`${p.title} ${p.description}`)), body: new Set(tokens(p.text)) }));
  return kws.map((k) => {
    const kt = new Set(tokens(k.term));
    let best: { path: string; score: number } | null = null;
    for (const x of idx) {
      const score = Math.max(overlapSets(kt, x.head), overlapSets(kt, x.body) * 0.7);
      if (!best || score > best.score) best = { path: x.p.path, score };
    }
    const score = best?.score ?? 0;
    return { term: k.term, status: score >= 0.99 ? "covered" : score >= 0.5 ? "partial" : "gap", page: score >= 0.5 ? best!.path : null, score };
  });
}

export type Cannibal = { kind: "search-console" | "on-site"; label: string; pages: string[]; detail: string };

/** Keyword cannibalisation: from Search Console when synced, otherwise from overlapping on-site targeting. */
export async function cannibalisation(inv?: Awaited<ReturnType<typeof inventory>>): Promise<{ items: Cannibal[]; hasGsc: boolean }> {
  const items: Cannibal[] = [];
  const since = new Date(Date.now() - 28 * 86_400_000);
  const rows = await db().gscRow.groupBy({ by: ["query", "page"], where: { date: { gte: since } }, _sum: { impressions: true, clicks: true }, _avg: { position: true } });
  const hasGsc = rows.length > 0;
  const byQuery = new Map<string, typeof rows>();
  for (const r of rows) if ((r._sum.impressions ?? 0) >= 10) byQuery.set(r.query, [...(byQuery.get(r.query) ?? []), r]);
  for (const [q, list] of byQuery) {
    if (list.length >= 2) items.push({ kind: "search-console", label: q, pages: list.map((l) => l.page), detail: list.map((l) => `${l._sum.impressions} impr · pos ${(l._avg.position ?? 0).toFixed(1)}`).join(" | ") });
  }
  // Tokenise each title once (it used to be redone for every pair: ~n² tokenisations) and only compare pages of the same type.
  const pages = (inv ?? (await inventory())).filter((p) => p.type !== "core").map((p) => ({ p, t: tokens(p.title) })).filter((x) => x.t.length >= 2);
  const byType = Map.groupBy(pages, (x) => x.p.type);
  outer: for (const group of byType.values()) {
    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length; j++) {
        if (overlap(group[i].t, group[j].t) >= 0.75) {
          items.push({ kind: "on-site", label: `"${group[i].p.title}" vs "${group[j].p.title}"`, pages: [group[i].p.path, group[j].p.path], detail: "Titles target nearly the same terms." });
          if (items.length >= 200) break outer; // only the first 60 are shown
        }
      }
    }
  }
  return { items: items.slice(0, 60), hasGsc };
}

/** Suggests which existing website page each untargeted keyword belongs on. */
export async function suggestForPages() {
  const kws = await db().keyword.findMany({ where: { status: "NEW", targetPath: null, needsVerification: false }, take: 60 });
  if (!kws.length) return 0;
  const pages = (await inventory()).filter((p) => p.type !== "article").map((p) => ({ path: p.path, name: p.title }));
  const known = new Set(pages.map((p) => p.path));
  const res = await llmJson<{ map: { term: string; path: string }[] }>(
    "research",
    `Map each keyword to the single best existing page, or null if none fits.
Pages: ${JSON.stringify(pages)}
Keywords: ${JSON.stringify(kws.map((k) => k.term))}
Return JSON: {"map":[{"term":"...","path":"/one/of/the/paths or null"}]}`,
    { purpose: "keyword_page_mapping" },
  );
  let n = 0;
  for (const m of res.map ?? []) {
    if (!m.path || !known.has(m.path)) continue;
    const r = await db().keyword.updateMany({ where: { term: norm(m.term) }, data: { targetPath: m.path } });
    n += r.count;
  }
  return n;
}

/** Turns coverage gaps into planned blog topics (ContentPlan rows). */
export async function recommendTopics(max = 8) {
  const cov = await coverage();
  const blocked = new Set((await db().keyword.findMany({ where: { needsVerification: true }, select: { term: true } })).map((k) => k.term));
  const gaps = cov.filter((c) => c.status !== "covered" && !blocked.has(c.term)).slice(0, 40).map((c) => c.term);
  if (!gaps.length) return 0;
  const plans = await db().contentPlan.findMany({ select: { topic: true }, take: 200 });
  const res = await llmJson<{ topics: { topic: string; keyword: string; angle: string; category: string; courseSlug: string }[] }>(
    "research",
    `Plan up to ${max} articles for the Cognicsa website blog (Cognicsa is a Bengaluru technology company: AI and software engineering services, embedded systems, automation, and the Cognicsa Academy training programmes) that would close these keyword gaps. Each must serve a reader's real question, not stuff keywords.
Gap keywords: ${JSON.stringify(gaps)}
Existing/planned topics (avoid duplicates): ${JSON.stringify(plans.map((p) => p.topic))}
Categories: ${JSON.stringify(categories.map((c) => c.slug))}
Related pages (courseSlug): ${JSON.stringify(offerings.map((o) => ({ slug: o.slug, name: o.name })))}
Return JSON: {"topics":[{"topic":"working title","keyword":"primary keyword","angle":"what makes it useful and original","category":"one category slug","courseSlug":"one related page slug"}]}`,
    { purpose: "topic_planning" },
  );
  let n = 0;
  const slugs = new Set(offerings.map((o) => o.slug)), cats = new Set(categories.map((c) => c.slug));
  for (const t of res.topics ?? []) {
    if (!t.topic || !cats.has(t.category as never) || !slugs.has(t.courseSlug)) continue;
    if (claimReason(t.keyword ?? "") || claimReason(t.topic)) continue;
    const kw = await db().keyword.findUnique({ where: { term: norm(t.keyword ?? "") } });
    await db().contentPlan.create({ data: { topic: t.topic.slice(0, 200), angle: t.angle, category: t.category, courseSlug: t.courseSlug, keywordId: kw?.id } });
    n++;
  }
  return n;
}

/** Per-keyword Search Console performance (last 28 days). Empty until Search Console is connected and synced. */
export async function keywordPerformance() {
  const since = new Date(Date.now() - 28 * 86_400_000);
  const agg = await db().gscRow.groupBy({ by: ["query"], where: { date: { gte: since } }, _sum: { clicks: true, impressions: true }, _avg: { position: true } });
  return new Map(agg.map((a) => [a.query.toLowerCase(), { clicks: a._sum.clicks ?? 0, impressions: a._sum.impressions ?? 0, position: a._avg.position ?? 0 }]));
}

/** Search Console performance for just the given keywords (one indexed lookup), instead of grouping every query. */
export async function keywordPerformanceFor(terms: string[]) {
  if (!terms.length) return new Map<string, { clicks: number; impressions: number; position: number }>();
  const since = new Date(Date.now() - 28 * 86_400_000);
  const agg = await db().gscRow.groupBy({ by: ["query"], where: { date: { gte: since }, query: { in: terms.map((t) => t.toLowerCase()) } }, _sum: { clicks: true, impressions: true }, _avg: { position: true } });
  return new Map(agg.map((a) => [a.query.toLowerCase(), { clicks: a._sum.clicks ?? 0, impressions: a._sum.impressions ?? 0, position: a._avg.position ?? 0 }]));
}
