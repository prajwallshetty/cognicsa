import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { basePath } from "@/lib/site";

export const DAY = 86_400_000;
/** Search Console data is final about 3 days late. */
export const LAG_DAYS = 3;
const startOfDay = (t: number) => { const d = new Date(t); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); };

export type Agg = { page: string; query: string; clicks: number; impressions: number; position: number };

export const toPath = (url: string) => {
  let p = url;
  try { p = new URL(url).pathname; } catch {}
  if (basePath && (p === basePath || p.startsWith(`${basePath}/`))) p = p.slice(basePath.length);
  return (p || "/").replace(/\/$/, "") || "/";
};

/** Final-data window ending LAG days ago. cur = latest `days`, prev = the `days` before it. */
export function windows(days = 28, now = Date.now()) {
  const end = startOfDay(now - LAG_DAYS * DAY).getTime();
  return { cur: { from: new Date(end - days * DAY), to: new Date(end) }, prev: { from: new Date(end - 2 * days * DAY), to: new Date(end - days * DAY) } };
}
export type Range = { from: Date; to: Date };

/** Rows aggregated by (page path, query) for [from, to). Position is impression-weighted. */
export async function aggregate(r: Range): Promise<Agg[]> {
  const rows = await db().$queryRaw<{ page: string; query: string; clicks: bigint; impressions: bigint; pos: number | null }[]>(Prisma.sql`
    SELECT page, query, SUM(clicks) clicks, SUM(impressions) impressions, SUM(position * impressions) / NULLIF(SUM(impressions), 0) pos
    FROM "GscRow" WHERE date >= ${r.from} AND date < ${r.to} GROUP BY page, query`);
  const merged = new Map<string, Agg>();
  for (const x of rows) {
    const page = toPath(x.page), k = `${page}\u0000${x.query}`;
    const prev = merged.get(k);
    const impressions = Number(x.impressions), clicks = Number(x.clicks), pos = x.pos ?? 0;
    if (prev) { const t = prev.impressions + impressions; prev.position = t ? (prev.position * prev.impressions + pos * impressions) / t : 0; prev.clicks += clicks; prev.impressions = t; }
    else merged.set(k, { page, query: x.query, clicks, impressions, position: pos });
  }
  return [...merged.values()];
}

export type Totals = { clicks: number; impressions: number; ctr: number; position: number };
export function totals(rows: Agg[]): Totals {
  const clicks = rows.reduce((a, r) => a + r.clicks, 0), impressions = rows.reduce((a, r) => a + r.impressions, 0);
  return { clicks, impressions, ctr: impressions ? clicks / impressions : 0, position: impressions ? rows.reduce((a, r) => a + r.position * r.impressions, 0) / impressions : 0 };
}
export const byPage = (rows: Agg[]) => {
  const m = new Map<string, Agg[]>();
  for (const r of rows) (m.get(r.page) ?? m.set(r.page, []).get(r.page)!).push(r);
  return new Map([...m].map(([p, v]) => [p, totals(v)] as const));
};
export const byQuery = (rows: Agg[]) => {
  const m = new Map<string, Agg[]>();
  for (const r of rows) (m.get(r.query) ?? m.set(r.query, []).get(r.query)!).push(r);
  return new Map([...m].map(([q, v]) => [q, totals(v)] as const));
};

export type Metric = "clicks" | "impressions" | "ctr" | "position" | "conversions";
export type Scope = { path?: string; query?: string; excludePaths?: string[] };

async function window(r: Range, scope: Scope, control: boolean) {
  const rows = (await aggregate(r)).filter((x) => {
    const inScope = (!scope.path || x.page === scope.path) && (!scope.query || x.query === scope.query);
    if (!control) return inScope;
    if (scope.query && !scope.path && x.query === scope.query) return false;
    return !(scope.excludePaths ?? [scope.path]).includes(x.page) && x.impressions > 0;
  });
  return totals(rows);
}

async function conversions(r: Range, path?: string, exclude?: string[]) {
  const ga = await db().ga4Page.findMany({ where: { date: { gte: r.from, lt: r.to } } });
  if (ga.length) {
    const rows = ga.filter((g) => (path ? toPath(g.page) === path : !(exclude ?? []).includes(toPath(g.page))));
    return { n: rows.reduce((a, g) => a + g.keyEvents, 0), source: "ga4" as const };
  }
  const leads = await db().lead.findMany({ where: { createdAt: { gte: r.from, lt: r.to } } });
  const rows = leads.filter((l) => (path ? l.page === path : !(exclude ?? []).includes(l.page ?? "")));
  return { n: rows.length, source: "leads" as const };
}

export type Effect = {
  metric: Metric; scope: Scope; periodDays: number; start: string;
  before: number; after: number; controlBefore: number; controlAfter: number; expected: number;
  relativeEffect: number | null; verdict: "IMPROVED" | "WORSENED" | "NO_CHANGE" | "INCONCLUSIVE";
  confounders: string[]; notes: string[]; source?: string;
};

/**
 * Compares a scope (page / query) before vs after `start` against a control made of every other page
 * (difference-in-differences style). This controls for site-wide demand and seasonality, but it is still
 * an observational comparison: the result is evidence of association, not proof of causation.
 */
export async function measureEffect(args: { metric: Metric; scope: Scope; start: Date; days: number; ignoreActionId?: string; ignoreExperimentId?: string }): Promise<Effect> {
  const { metric, scope, start, days } = args;
  const t0 = startOfDay(start.getTime());
  const before: Range = { from: new Date(t0.getTime() - days * DAY), to: t0 };
  const after: Range = { from: t0, to: new Date(t0.getTime() + days * DAY) };
  const notes: string[] = [];
  const confounders: string[] = [];
  let b: number, a: number, cb: number, ca: number, expected: number, rel: number | null = null, source: string | undefined;
  let verdict: Effect["verdict"] = "INCONCLUSIVE";

  if (metric === "conversions") {
    const [x, y, cx, cy] = await Promise.all([conversions(before, scope.path), conversions(after, scope.path), conversions(before, undefined, scope.excludePaths ?? [scope.path ?? ""]), conversions(after, undefined, scope.excludePaths ?? [scope.path ?? ""])]);
    b = x.n; a = y.n; cb = cx.n; ca = cy.n; source = x.source;
    expected = cb > 0 ? b * (ca / cb) : b;
    if (b + a < 5) notes.push("Too few enquiries/conversions to judge (fewer than 5 across both periods).");
    else { rel = (a - expected) / Math.max(expected, 1); verdict = Math.abs(a - expected) > 2 * Math.sqrt(Math.max(expected, 1)) && Math.abs(rel) >= 0.25 ? (a > expected ? "IMPROVED" : "WORSENED") : "NO_CHANGE"; }
  } else {
    const [wb, wa, cwb, cwa] = await Promise.all([window(before, scope, false), window(after, scope, false), window(before, scope, true), window(after, scope, true)]);
    if (metric === "clicks" || metric === "impressions") {
      b = wb[metric]; a = wa[metric]; cb = cwb[metric]; ca = cwa[metric];
      expected = cb > 0 ? b * (ca / cb) : b;
      if (b < (metric === "clicks" ? 10 : 100)) notes.push(`Baseline too small (${b} ${metric} in the ${days} days before) to draw a conclusion.`);
      else { rel = (a - expected) / Math.max(expected, 1); verdict = Math.abs(a - expected) > 2 * Math.sqrt(Math.max(expected, 1)) && Math.abs(rel) >= 0.15 ? (a > expected ? "IMPROVED" : "WORSENED") : "NO_CHANGE"; }
    } else if (metric === "ctr") {
      b = wb.ctr; a = wa.ctr; cb = cwb.ctr; ca = cwa.ctr;
      expected = cb > 0 ? b * (ca / cb) : b;
      const se = Math.sqrt(Math.max(expected * (1 - expected), 0) / Math.max(wa.impressions, 1));
      if (wb.impressions < 100 || wa.impressions < 100) notes.push("Fewer than 100 impressions in a period — CTR is too noisy to judge.");
      else { rel = expected ? (a - expected) / expected : null; verdict = Math.abs(a - expected) > 2 * se && rel != null && Math.abs(rel) >= 0.1 ? (a > expected ? "IMPROVED" : "WORSENED") : "NO_CHANGE"; }
    } else {
      b = wb.position; a = wa.position; cb = cwb.position; ca = cwa.position;
      expected = b + (ca - cb);
      if (wb.impressions < 50 || wa.impressions < 50) notes.push("Fewer than 50 impressions in a period — average position is too noisy to judge.");
      else { rel = a - expected; verdict = Math.abs(rel) >= 1 ? (rel < 0 ? "IMPROVED" : "WORSENED") : "NO_CHANGE"; notes.push("Lower position number is better. relativeEffect is in positions."); }
    }
  }

  // Confounders: other changes touching the same page in the combined window.
  const overlapFrom = before.from, overlapTo = after.to;
  if (scope.path) {
    const others = await db().seoAction.findMany({ where: { path: scope.path, executedAt: { gte: overlapFrom, lt: overlapTo }, ...(args.ignoreActionId ? { id: { not: args.ignoreActionId } } : {}) }, select: { title: true } });
    for (const o of others) confounders.push(`Another action ran on this page: ${o.title}`);
    const exps = await db().experiment.findMany({ where: { path: scope.path, startedAt: { gte: overlapFrom, lt: overlapTo }, ...(args.ignoreExperimentId ? { id: { not: args.ignoreExperimentId } } : {}), ...(args.ignoreActionId ? { OR: [{ actionId: null }, { actionId: { not: args.ignoreActionId } }] } : {}) }, select: { name: true } });
    for (const e of exps) confounders.push(`Another experiment ran on this page: ${e.name}`);
    const art = scope.path.startsWith("/learn/") ? await db().article.findFirst({ where: { slug: scope.path.slice(7), publishedAt: { gte: overlapFrom, lt: overlapTo } } }) : null;
    if (art) confounders.push("The article was first published inside this window.");
  }
  if (confounders.length) notes.push("Other changes overlap this window, so the result cannot be attributed to a single change.");
  notes.push("Compared with every other page as a control (adjusts for site-wide demand/seasonality). This shows association, not proof of causation.");
  return { metric, scope, periodDays: days, start: t0.toISOString().slice(0, 10), before: b, after: a, controlBefore: cb, controlAfter: ca, expected, relativeEffect: rel, verdict, confounders, notes, source };
}
