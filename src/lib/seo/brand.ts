import "server-only";
import { db } from "@/lib/prisma";

import { agg, BRAND_QUERIES, isBranded, matches, type Agg, type Row } from "./brand-rules";
export { BRAND_QUERIES, isBranded, type Agg };

async function byQuery(from: Date, to: Date): Promise<Row[]> {
  const r = await db().$queryRaw<{ query: string; clicks: bigint | number; impressions: bigint | number; pos: number | null }[]>`
    SELECT "query", SUM("clicks") AS clicks, SUM("impressions") AS impressions,
           COALESCE(SUM("position" * "impressions") / NULLIF(SUM("impressions"), 0), 0) AS pos
    FROM "GscRow" WHERE "date" >= ${from} AND "date" < ${to} GROUP BY "query"`;
  return r.map((x) => ({ query: x.query, clicks: Number(x.clicks), impressions: Number(x.impressions), pos: Number(x.pos ?? 0) }));
}

const day = 86_400_000;
export type BrandReport = {
  hasData: boolean;
  days: number;
  branded: Agg; nonBranded: Agg;
  prevBranded: Agg; prevNonBranded: Agg;
  tracked: { label: string; cur: Agg; prev: Agg; seenQueries: string[] }[];
  topBranded: Row[]; topNonBranded: Row[];
};

/** Brand versus non-brand search performance, from the Search Console rows stored by the existing sync. Nothing is estimated. */
export async function brandReport(days = 28): Promise<BrandReport> {
  const end = new Date(Date.now() + day), mid = new Date(Date.now() - days * day), start = new Date(Date.now() - 2 * days * day);
  const [cur, prev] = await Promise.all([byQuery(mid, end), byQuery(start, mid)]);
  const split = (rows: Row[]) => ({ b: rows.filter((r) => isBranded(r.query)), n: rows.filter((r) => !isBranded(r.query)) });
  const c = split(cur), p = split(prev);
  const top = (rows: Row[]) => [...rows].sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions).slice(0, 10);
  return {
    hasData: cur.length + prev.length > 0, days,
    branded: agg(c.b), nonBranded: agg(c.n), prevBranded: agg(p.b), prevNonBranded: agg(p.n),
    tracked: BRAND_QUERIES.map((t) => {
      const rc = cur.filter((r) => matches(r.query, t.all, t.exact)), rp = prev.filter((r) => matches(r.query, t.all, t.exact));
      return { label: t.label, cur: agg(rc), prev: agg(rp), seenQueries: top(rc).slice(0, 3).map((r) => r.query) };
    }),
    topBranded: top(c.b), topNonBranded: top(c.n),
  };
}
