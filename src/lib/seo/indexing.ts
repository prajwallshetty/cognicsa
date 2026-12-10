import "server-only";
import { db } from "@/lib/prisma";
import { routes } from "@/lib/routes";
import { site } from "@/lib/site";
import { allPosts } from "@/lib/blog/posts";
import { googleMeta, inspectUrl } from "@/lib/integrations/google/google";
import { urlInProperty } from "./property";
import { diagnose, groupOf, hostProblems, type GroupKey, type HostProbe, type State } from "./indexing-rules";

/**
 * Indexing diagnostics. Every "indexed" claim comes from a stored Google URL Inspection answer; a URL that appears in the
 * sitemap but has never been inspected is reported as "not checked", never as indexed.
 */

export { GROUPS, groupOf, diagnose, type GroupKey, type State, type Diagnosis, type HostProbe } from "./indexing-rules";
export type ImportantUrl = { path: string; url: string; group: GroupKey; groupLabel: string };

/** The public URLs the sitemap offers, grouped as in the visibility brief. Blog URLs exist only once articles are published. */
export async function importantUrls(): Promise<ImportantUrl[]> {
  const paths = routes.map((r) => r.path);
  const posts = await allPosts().catch(() => []);
  if (posts.length) paths.push("/blog", ...posts.map((p) => `/blog/${p.slug}`));
  return paths.map((path) => {
    const g = groupOf(path);
    return { path, url: new URL(path, site.url).toString(), group: g.key, groupLabel: g.label };
  });
}

/** The newest stored inspection per URL. */
export async function latestInspections(urls: string[]) {
  const rows = await db().urlInspection.findMany({ where: { url: { in: urls } }, orderBy: { inspectedAt: "desc" }, distinct: ["url"] });
  return new Map(rows.map((r) => [r.url, r]));
}

export async function indexingReport() {
  const urls = await importantUrls();
  const latest = await latestInspections(urls.map((u) => u.url));
  const rows = urls.map((u) => ({ ...u, inspection: latest.get(u.url) ?? null, diagnosis: diagnose(latest.get(u.url)) }));
  const count = (s: State) => rows.filter((r) => r.diagnosis.state === s).length;
  const meta = await googleMeta().catch(() => ({} as { gscSite?: string | null }));
  // URLs outside the selected property can never be inspected: the property and the site's declared host disagree.
  const outsideProperty = meta.gscSite ? rows.filter((r) => !urlInProperty(r.url, meta.gscSite!)).length : 0;
  return { rows, total: rows.length, indexed: count("INDEXED"), notIndexed: count("NOT_INDEXED"), notChecked: count("NOT_CHECKED"), property: meta.gscSite ?? null, outsideProperty };
}

/** Google's documented limit is 2,000 inspections per property per day; stay well under it and leave room for manual ones. */
export const DAILY_INSPECTION_BUDGET = 400;

/**
 * Inspects URLs whose last answer is missing or older than `staleHours`, oldest first, at most `max` per run.
 * Stops at the daily budget or the first quota error so Google's API is not hammered.
 */
export async function syncIndexing(opts: { max?: number; staleHours?: number; force?: boolean; by?: string } = {}, log: (m: string) => void = () => {}) {
  const { max = 12, staleHours = 24, force = false, by } = opts;
  const meta = await googleMeta();
  if (!meta.gscSite) throw new Error("No Search Console property is selected. Choose one under Settings → Integrations.");
  // Only URLs inside the connected property can be inspected; the others are reported by hostCheck() instead.
  const all = await importantUrls();
  const urls = all.filter((u) => urlInProperty(u.url, meta.gscSite!));
  const outside = all.length - urls.length;
  if (!urls.length) throw new Error(`None of the site's URLs (${all[0]?.url ?? site.url}) is inside the selected Search Console property (${meta.gscSite}), so Google cannot be asked about them. Select the property that matches ${new URL(site.url).host}.`);
  const latest = await latestInspections(urls.map((u) => u.url));
  const cutoff = Date.now() - staleHours * 3_600_000;
  const due = urls.filter((u) => force || !latest.get(u.url) || latest.get(u.url)!.inspectedAt.getTime() < cutoff).sort((a, b) => (latest.get(a.url)?.inspectedAt.getTime() ?? 0) - (latest.get(b.url)?.inspectedAt.getTime() ?? 0));
  const used = await db().urlInspection.count({ where: { inspectedAt: { gte: new Date(Date.now() - 86_400_000) } } });
  const room = Math.max(0, DAILY_INSPECTION_BUDGET - used);
  const batch = due.slice(0, Math.min(max, room));
  let done = 0, failed = 0, stopped: string | null = null;
  for (const u of batch) {
    try { await inspectUrl(u.url, by ?? "automation"); done++; } catch (e) {
      const m = e instanceof Error ? e.message : String(e);
      failed++; log(`${u.path}: ${m}`);
      if (/quota|429|not granted|permission|not inside/i.test(m)) { stopped = m; break; }
    }
  }
  const r = { outside, due: due.length, inspected: done, failed, skippedForBudget: Math.max(0, Math.min(max, due.length) - batch.length), stopped };
  log(`Inspections: ${done} done, ${failed} failed, ${due.length} were due${stopped ? `; stopped early: ${stopped}` : ""}`);
  return r;
}

// ---- Host consistency (live) -------------------------------------------------------------------------------------

export type HostCheck = {
  checkedAt: string;
  canonicalHost: string;
  canonical: HostProbe;
  alternate: HostProbe;
  sitemapOk: boolean | null;
  sitemapRedirecting: string[];
  sitemapUrls: number;
  robotsSitemap: string | null;
  robotsSitemapStatus: number | null;
  problems: { severity: "CRITICAL" | "HIGH" | "MEDIUM"; message: string; fix: string }[];
};

const UA = { "User-Agent": "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html) CognicsaHostCheck/1.0" };
async function probe(url: string): Promise<HostProbe> {
  try {
    const r = await fetch(url, { redirect: "manual", headers: UA, signal: AbortSignal.timeout(10_000) });
    return { url, status: r.status, location: r.headers.get("location") };
  } catch (e) {
    return { url, status: null, location: null, error: e instanceof Error ? e.message : String(e) };
  }
}

/**
 * Checks that the host the site declares as canonical is the one that actually answers 200, that the other host
 * redirects to it, and that every sitemap URL resolves without a redirect. This is the failure that kept Google
 * from discovering the homepage: canonical host and live host disagreed.
 */
export async function hostCheck(): Promise<HostCheck> {
  const base = new URL(site.url);
  const alt = new URL(site.url);
  alt.hostname = base.hostname.startsWith("www.") ? base.hostname.slice(4) : `www.${base.hostname}`;
  const [canonical, alternate] = await Promise.all([probe(`${base.origin}/`), probe(`${alt.origin}/`)]);
  const problems: HostCheck["problems"] = hostProblems(base, alt, canonical, alternate);
  // sitemap + robots
  let sitemapOk: boolean | null = null, sitemapUrls = 0;
  const sitemapRedirecting: string[] = [];
  let robotsSitemap: string | null = null, robotsSitemapStatus: number | null = null;
  try {
    const r = await fetch(`${base.origin}/robots.txt`, { headers: UA, redirect: "manual", signal: AbortSignal.timeout(10_000) });
    const t = r.ok ? await r.text() : "";
    robotsSitemap = t.match(/^\s*sitemap:\s*(\S+)/im)?.[1] ?? null;
    if (robotsSitemap) robotsSitemapStatus = (await probe(robotsSitemap)).status;
    if (!robotsSitemap && r.ok) problems.push({ severity: "MEDIUM", message: "robots.txt does not reference a sitemap.", fix: `Add 'Sitemap: ${base.origin}/sitemap.xml'.` });
    if (robotsSitemap && robotsSitemapStatus !== null && robotsSitemapStatus !== 200) problems.push({ severity: "HIGH", message: `The sitemap named in robots.txt (${robotsSitemap}) returns ${robotsSitemapStatus}.`, fix: "Serve the sitemap with 200 on the declared host." });
  } catch { /* reported through the homepage probe */ }
  try {
    const r = await fetch(`${base.origin}/sitemap.xml`, { headers: UA, redirect: "manual", signal: AbortSignal.timeout(10_000) });
    if (r.status === 200) {
      const locs = [...(await r.text()).matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1]);
      sitemapUrls = locs.length;
      sitemapOk = locs.length > 0;
      // Check a spread of URLs: the homepage plus every fifth entry keeps this cheap on a large site.
      for (const u of locs.filter((_, i) => i === 0 || i % 5 === 0).slice(0, 8)) {
        const p = await probe(u);
        if (p.status !== 200) sitemapRedirecting.push(`${u} → ${p.status ?? "no response"}${p.location ? ` ${p.location}` : ""}`);
      }
      if (sitemapRedirecting.length) problems.push({ severity: "CRITICAL", message: `Sitemap URLs do not resolve with 200 (${sitemapRedirecting.length} of the sampled URLs redirect or fail).`, fix: "Every sitemap URL must be the final, 200 address. Align the hosting redirect with NEXT_PUBLIC_SITE_URL." });
    } else {
      sitemapOk = false;
      problems.push({ severity: "CRITICAL", message: `${base.origin}/sitemap.xml returned ${r.status}${r.headers.get("location") ? ` → ${r.headers.get("location")}` : ""}.`, fix: "The sitemap must be served with 200 on the canonical host." });
    }
  } catch (e) {
    sitemapOk = false;
    problems.push({ severity: "HIGH", message: `The sitemap could not be fetched (${e instanceof Error ? e.message : e}).`, fix: "Check availability of /sitemap.xml." });
  }
  return { checkedAt: new Date().toISOString(), canonicalHost: base.host, canonical, alternate, sitemapOk, sitemapRedirecting, sitemapUrls, robotsSitemap, robotsSitemapStatus, problems };
}

const KEY = "indexing_host_check";
export async function runHostCheck() {
  const r = await hostCheck();
  await db().setting.upsert({ where: { key: KEY }, create: { key: KEY, value: r as never }, update: { value: r as never } });
  return r;
}
export async function lastHostCheck(): Promise<HostCheck | null> {
  const row = await db().setting.findUnique({ where: { key: KEY } });
  return (row?.value as HostCheck | undefined) ?? null;
}
