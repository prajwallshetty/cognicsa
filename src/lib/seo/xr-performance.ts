import "server-only";
import { db } from "@/lib/prisma";
import { normalizePath } from "./paths";
import { XR_AREA, XR_COURSE_SLUG, XR_KEYWORDS, XR_PATH } from "./programme-priority";
import { XR_ENQUIRY_OPTION, XR_ENTRY_TYPE, XR_SLUG } from "@/lib/content/xr-programme";

type Agg = { clicks: number; impressions: number; position: number | null; ctr: number | null };
const agg = (rows: { clicks: number; impressions: number; position: number }[]): Agg => {
  const clicks = rows.reduce((a, r) => a + r.clicks, 0), impressions = rows.reduce((a, r) => a + r.impressions, 0);
  const w = rows.reduce((a, r) => a + r.position * r.impressions, 0);
  return { clicks, impressions, position: impressions ? w / impressions : null, ctr: impressions ? clicks / impressions : null };
};

/**
 * AR / VR / XR programme performance, entirely from stored data: Search Console rows, GA4 landing pages, the anonymous
 * lead records and the article/content-plan tables. Nothing is estimated; empty sources are reported as empty.
 */
export async function xrPerformance(days = 28) {
  const now = Date.now();
  const from = new Date(now - days * 86_400_000), prevFrom = new Date(now - 2 * days * 86_400_000);
  const [articles, plans, tracked, integrations, entry] = await Promise.all([
    db().article.findMany({ where: { courseSlug: XR_COURSE_SLUG }, select: { slug: true, title: true, status: true, publishedAt: true, targetKeyword: true }, orderBy: { updatedAt: "desc" }, take: 100 }),
    db().contentPlan.groupBy({ by: ["status"], where: { courseSlug: XR_COURSE_SLUG }, _count: true }),
    db().keyword.findMany({ where: { OR: [{ cluster: XR_AREA }, { term: { in: XR_KEYWORDS } }, { targetPath: XR_PATH }] }, select: { term: true, status: true, priority: true, targetPath: true }, take: 200 }),
    db().integration.findMany({ where: { key: { in: ["gsc", "ga4"] } }, select: { key: true, lastSyncAt: true, lastError: true } }),
    db().cmsEntry.findFirst({ where: { type: XR_ENTRY_TYPE, slug: XR_SLUG }, select: { id: true, status: true, updatedAt: true } }),
  ]);
  const published = articles.filter((a) => a.status === "PUBLISHED");
  const articlePaths = published.map((a) => `/blog/${a.slug}`);
  const paths = [XR_PATH, ...articlePaths];
  const terms = [...new Set([...XR_KEYWORDS, ...tracked.map((k) => k.term)])];

  const [gscPeriod, gscPrev, kwRows, ga, gaPrev, leads, leadsPrev, leadChannels] = await Promise.all([
    db().gscRow.findMany({ where: { date: { gte: from }, OR: paths.map((p) => ({ page: { endsWith: p } })) }, select: { query: true, page: true, clicks: true, impressions: true, position: true } }),
    db().gscRow.findMany({ where: { date: { gte: prevFrom, lt: from }, page: { endsWith: XR_PATH } }, select: { clicks: true, impressions: true, position: true } }),
    db().gscRow.findMany({ where: { date: { gte: from }, query: { in: terms } }, select: { query: true, page: true, clicks: true, impressions: true, position: true } }),
    db().ga4Page.findMany({ where: { date: { gte: from }, page: { in: paths } }, select: { page: true, sessions: true, organicSessions: true, keyEvents: true, views: true } }),
    db().ga4Page.findMany({ where: { date: { gte: prevFrom, lt: from }, page: XR_PATH }, select: { sessions: true } }),
    db().lead.count({ where: { course: XR_ENQUIRY_OPTION, createdAt: { gte: from } } }),
    db().lead.count({ where: { course: XR_ENQUIRY_OPTION, createdAt: { gte: prevFrom, lt: from } } }),
    db().lead.groupBy({ by: ["channel"], where: { course: XR_ENQUIRY_OPTION, createdAt: { gte: from } }, _count: true }),
  ]);

  // Search Console stores full URLs; match by normalized path so apex/www and trailing slashes group together.
  const onPath = (p: string) => (r: { page: string }) => normalizePath(r.page.replace(/^https?:\/\/[^/]+/, "")) === p;
  const pageRows = gscPeriod.filter(onPath(XR_PATH));
  const queries = new Map<string, { clicks: number; impressions: number; position: number }[]>();
  for (const r of pageRows) queries.set(r.query, [...(queries.get(r.query) ?? []), r]);
  const topQueries = [...queries].map(([query, rows]) => ({ query, ...agg(rows) })).sort((a, b) => b.impressions - a.impressions).slice(0, 15);

  const keywords = terms.map((term) => {
    const rows = kwRows.filter((r) => r.query === term);
    const k = tracked.find((x) => x.term === term);
    return { term, ...agg(rows), ranksOnProgramme: rows.some(onPath(XR_PATH)), tracked: Boolean(k), status: k?.status ?? null, priority: k?.priority ?? null };
  }).sort((a, b) => b.impressions - a.impressions || a.term.localeCompare(b.term));

  const gaSum = (rows: { sessions: number; organicSessions?: number; keyEvents?: number; views?: number }[]) => ({
    sessions: rows.reduce((a, r) => a + r.sessions, 0), organicSessions: rows.reduce((a, r) => a + (r.organicSessions ?? 0), 0),
    keyEvents: rows.reduce((a, r) => a + (r.keyEvents ?? 0), 0), views: rows.reduce((a, r) => a + (r.views ?? 0), 0),
  });

  return {
    days,
    path: XR_PATH,
    search: { ...agg(pageRows), prev: agg(gscPrev), hasData: gscPeriod.length + kwRows.length > 0 },
    landing: { ...gaSum(ga.filter((r) => r.page === XR_PATH)), prevSessions: gaSum(gaPrev).sessions, hasData: ga.length > 0 },
    enquiries: { count: leads, prev: leadsPrev, byChannel: leadChannels.map((c) => ({ channel: c.channel, count: c._count })) },
    keywords,
    topQueries,
    articles: {
      published: published.map((a) => {
        const p = `/blog/${a.slug}`;
        return { ...a, path: p, search: agg(gscPeriod.filter(onPath(p))), sessions: gaSum(ga.filter((r) => r.page === p)).sessions };
      }),
      drafts: articles.filter((a) => a.status !== "PUBLISHED").map((a) => ({ slug: a.slug, title: a.title, status: a.status })),
      plans: Object.fromEntries(plans.map((p) => [p.status, p._count])) as Record<string, number>,
    },
    sync: Object.fromEntries(integrations.map((i) => [i.key, { at: i.lastSyncAt, error: i.lastError }])) as Record<string, { at: Date | null; error: string | null }>,
    cms: entry ? { id: entry.id, status: entry.status, updatedAt: entry.updatedAt } : null,
  };
}
export type XrPerformance = Awaited<ReturnType<typeof xrPerformance>>;
