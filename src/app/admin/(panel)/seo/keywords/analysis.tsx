import { cannibalisation, coverage } from "@/lib/seo/keywords";
import { inventory } from "@/lib/seo/inventory";
import { keywordOverlaps } from "@/lib/seo/student-keywords";
import { db } from "@/lib/prisma";
import { cachedAt, memo } from "@/lib/cache";
import { Badge, Panel } from "@/components/admin/ui";

/** The slow, whole-catalogue analysis (page inventory, Search Console grouping, word overlap). Cached 10 min, refreshed in the
 *  background, invalidated when keywords change, and streamed in after the table so it never blocks the page. */
const KEY = "keyword-analysis:v1";
export async function Analysis() {
  const data = await memo(KEY, async () => {
    const inv = await inventory({ live: false }); // never crawl the site from a page view
    const [cov, cannibal, terms] = await Promise.all([coverage(inv), cannibalisation(inv), db().keyword.findMany({ where: { status: { not: "IGNORED" } }, select: { term: true }, take: 1000 })]);
    return { cov, cannibal, overlaps: keywordOverlaps(terms.map((k) => k.term)) };
  }, { ttlMs: 10 * 60_000, staleMs: 50 * 60_000, tags: ["keywords", "gsc"] });
  const { cov, cannibal, overlaps } = data;
  const at = cachedAt(KEY);
  return (
    <>
      <p className="mt-4 text-xs text-muted" data-analysis-at>Analysis (from the site&apos;s content modules and stored articles; the live crawl runs in background jobs) computed {at ? at.toISOString().slice(0, 16).replace("T", " ") + " UTC" : "just now"}; it refreshes automatically and after keyword changes.</p>
      <div className="mt-2 grid gap-4 lg:grid-cols-2">
        <Panel title="Content coverage" description="Whether the site already has a page for each keyword (word overlap with page titles and content).">
          {cov.length ? <ul className="space-y-1 text-sm">{cov.slice(0, 30).map((c) => <li key={c.term} className="flex items-center justify-between gap-3"><span>{c.term}</span><Badge tone={c.status === "covered" ? "ok" : c.status === "partial" ? "warn" : "bad"}>{c.status}{c.page ? ` · ${c.page}` : ""}</Badge></li>)}</ul> : <p className="text-sm text-muted">No keywords to assess.</p>}
        </Panel>
      </div>
      <Panel title="Keyword cannibalisation" description={cannibal.hasGsc ? "Pages competing for the same query (Search Console) and near-duplicate targets on the site." : "On-site overlap only. Connect Search Console to detect queries where several pages compete."} className="mt-4">
        {cannibal.items.length ? <ul className="space-y-2 text-sm">{cannibal.items.map((c, i) => <li key={i}><Badge tone={c.kind === "search-console" ? "warn" : "muted"}>{c.kind}</Badge> <strong>{c.label}</strong> — {c.detail}<span className="block break-all text-xs text-muted">{c.pages.join(" · ")}</span></li>)}</ul> : <p className="text-sm text-muted">No conflicts detected.</p>}
      </Panel>
      <Panel title="Overlapping keywords" description="Give each group one page. Separate pages for these would compete with each other." className="mt-4">
        {overlaps.length ? <ul className="max-h-72 space-y-1 overflow-auto text-sm">{overlaps.map((o, i) => <li key={i}><Badge tone={o.kind === "duplicate" ? "warn" : "muted"}>{o.kind}</Badge> {o.terms.join("  ·  ")}</li>)}</ul> : <p className="text-sm text-muted">No overlapping keywords.</p>}
      </Panel>
    </>
  );
}

export function AnalysisSkeleton() {
  return <div className="mt-4 space-y-4" aria-busy="true" aria-label="Loading keyword analysis">{[0, 1, 2].map((i) => <div key={i} className="h-32 animate-pulse rounded-[var(--radius-md)] bg-slate-100" />)}</div>;
}
