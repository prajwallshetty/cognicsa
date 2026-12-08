import "server-only";
import { db } from "@/lib/prisma";
import { site } from "@/lib/site";

/**
 * PageSpeed Insights (Google's pagespeedonline v5 API).
 *
 *  - LAB data: one Lighthouse run from Google's servers on a simulated device and network. Reproducible, but not what real visitors see.
 *  - FIELD data: real Chrome users over the previous 28 days (CrUX). Only present when the URL (or, failing that, the whole origin)
 *    has enough traffic. INP exists only as field data.
 *
 * The two are stored and shown separately and never blended. A missing metric stays missing: nothing is estimated.
 * PAGESPEED_API_KEY is optional (the API allows a small keyless quota); it is sent from the server only.
 * PAGESPEED_BASE_URL redirects the API to a stand-in origin (automated tests only).
 */
export type Strategy = "mobile" | "desktop";
export type LabMetrics = { lcpMs: number | null; fcpMs: number | null; cls: number | null; tbtMs: number | null; ttfbMs: number | null; speedIndexMs: number | null };
export type FieldMetric = { value: number | null; category: string | null };
export type FieldMetrics = { lcpMs?: FieldMetric; inpMs?: FieldMetric; cls?: FieldMetric; fcpMs?: FieldMetric; ttfbMs?: FieldMetric };

const endpoint = () => `${(process.env.PAGESPEED_BASE_URL ?? "https://www.googleapis.com").replace(/\/$/, "")}/pagespeedonline/v5/runPagespeed`;
export const pageSpeedKeyConfigured = () => Boolean(process.env.PAGESPEED_API_KEY?.trim());

type Audit = { numericValue?: number };
type CruxMetric = { percentile?: number; category?: string };
type Crux = { metrics?: Record<string, CruxMetric>; origin_fallback?: boolean };

function fieldFrom(c: Crux | undefined): FieldMetrics | null {
  const m = c?.metrics;
  if (!m || !Object.keys(m).length) return null;
  const pick = (k: string, scale = 1): FieldMetric | undefined => (m[k] ? { value: m[k].percentile == null ? null : m[k].percentile / scale, category: m[k].category ?? null } : undefined);
  // CrUX reports CLS as an integer percentile scaled by 100.
  return { lcpMs: pick("LARGEST_CONTENTFUL_PAINT_MS"), inpMs: pick("INTERACTION_TO_NEXT_PAINT"), cls: pick("CUMULATIVE_LAYOUT_SHIFT_SCORE", 100), fcpMs: pick("FIRST_CONTENTFUL_PAINT_MS"), ttfbMs: pick("EXPERIMENTAL_TIME_TO_FIRST_BYTE") };
}

/** Runs PageSpeed Insights for one URL and stores the result — or the error, so failures are visible rather than silent. */
export async function runPageSpeed(url: string, strategy: Strategy) {
  const q = new URLSearchParams({ url, strategy, category: "performance" });
  if (process.env.PAGESPEED_API_KEY?.trim()) q.set("key", process.env.PAGESPEED_API_KEY.trim());
  let error: string | null = null;
  let score: number | null = null, lab: LabMetrics | null = null, field: FieldMetrics | null = null, fieldScope: string | null = null;
  try {
    const res = await fetch(`${endpoint()}?${q}`, { signal: AbortSignal.timeout(120_000) });
    const text = await res.text();
    let j: { error?: { message?: string }; lighthouseResult?: { categories?: { performance?: { score?: number | null } }; audits?: Record<string, Audit> }; loadingExperience?: Crux; originLoadingExperience?: Crux } = {};
    try { j = JSON.parse(text); } catch { /* handled below */ }
    if (!res.ok) throw new Error(res.status === 429 ? "PageSpeed Insights quota reached. Add PAGESPEED_API_KEY or try later." : (j.error?.message ?? `HTTP ${res.status}`));
    const a = j.lighthouseResult?.audits ?? {};
    const n = (k: string) => (typeof a[k]?.numericValue === "number" ? a[k].numericValue! : null);
    const sc = j.lighthouseResult?.categories?.performance?.score;
    score = typeof sc === "number" ? Math.round(sc * 100) : null;
    lab = { lcpMs: n("largest-contentful-paint"), fcpMs: n("first-contentful-paint"), cls: n("cumulative-layout-shift"), tbtMs: n("total-blocking-time"), ttfbMs: n("server-response-time"), speedIndexMs: n("speed-index") };
    const urlField = fieldFrom(j.loadingExperience);
    if (urlField && !j.loadingExperience?.origin_fallback) { field = urlField; fieldScope = "URL"; }
    else { const o = fieldFrom(j.originLoadingExperience) ?? urlField; if (o) { field = o; fieldScope = "ORIGIN"; } }
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }
  return db().pageSpeedRun.create({ data: { url, strategy, score, lab: (lab ?? undefined) as never, field: (field ?? undefined) as never, fieldScope, error } });
}

/** Key pages to measure on a schedule: home plus the main section pages (kept small to respect API quota). */
export function scanTargets(limit = 6): string[] {
  const paths = ["/", "/academy", "/technologies", "/academy/programmes", "/academy/workshops", "/contact"];
  // PageSpeed Insights fetches from Google's servers, so these are the public URLs (not AUDIT_BASE_URL).
  return paths.slice(0, limit).map((p) => (p === "/" ? `${site.url}/` : `${site.url}${p}`));
}

export async function pageSpeedScan(log: (m: string) => void, urls = scanTargets()) {
  let ok = 0, failed = 0;
  for (const u of urls) {
    const r = await runPageSpeed(u, "mobile");
    if (r.error) { failed++; log(`${u}: ${r.error}`); } else { ok++; log(`${u}: score ${r.score ?? "n/a"}${r.field ? ` · field data (${r.fieldScope})` : " · no field data"}`); }
  }
  return { ok, failed };
}

export type LatestRun = Awaited<ReturnType<typeof latestRuns>>[number];
/** The newest run for each URL + strategy. */
export async function latestRuns() {
  const rows = await db().pageSpeedRun.findMany({ orderBy: { fetchedAt: "desc" }, take: 200 });
  const seen = new Set<string>();
  return rows.filter((r) => { const k = `${r.url}|${r.strategy}`; if (seen.has(k)) return false; seen.add(k); return true; });
}
