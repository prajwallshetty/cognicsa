/** Brand searches the visibility brief asks to monitor. `all` words must appear in the query (any listed alias counts). */
export const BRAND_QUERIES: { label: string; all: string[][]; exact?: string }[] = [
  { label: "Cognicsa", all: [["cognicsa"]], exact: "cognicsa" },
  { label: "Cognicsa software", all: [["cognicsa"], ["software"]] },
  { label: "Cognicsa AI", all: [["cognicsa"], ["ai", "artificial intelligence"]] },
  { label: "Cognicsa Bangalore", all: [["cognicsa"], ["bangalore", "bengaluru"]] },
  { label: "Cognicsa Poland", all: [["cognicsa"], ["poland", "polska"]] },
  { label: "Cognicsa Warsaw", all: [["cognicsa"], ["warsaw", "warszawa"]] },
];

/** A search is branded when it names the company. Spaces are ignored, so "cogni csa" is not guessed at but "cognicsa software" is. */
export const isBranded = (q: string) => q.toLowerCase().replace(/\s+/g, "").includes("cognicsa");
export const matches = (q: string, all: string[][], exact?: string) => { const t = q.toLowerCase().trim(); if (exact) return t === exact; return all.every((alts) => alts.some((a) => (a.length <= 2 ? new RegExp(`(^|[^a-z])${a}([^a-z]|$)`).test(t) : t.includes(a)))); };

export type Row = { query: string; clicks: number; impressions: number; pos: number };
export type Agg = { clicks: number; impressions: number; ctr: number | null; position: number | null };
export const agg = (rows: Row[]): Agg => {
  const clicks = rows.reduce((a, r) => a + r.clicks, 0), impressions = rows.reduce((a, r) => a + r.impressions, 0);
  // Average position weighted by impressions, as Search Console reports it.
  const position = impressions ? rows.reduce((a, r) => a + r.pos * r.impressions, 0) / impressions : null;
  return { clicks, impressions, ctr: impressions ? clicks / impressions : null, position };
};

