import Link from "next/link";
import { ExternalLink, PenLine, TrendingUp, TrendingDown, AlertTriangle } from "lucide-react";
import { requirePage } from "@/lib/auth/session";
import { resolveRange } from "@/lib/analytics/range";
import { getPublishingCentreData, type ContentRow } from "@/lib/seo/publishing-centre";
import { Badge, PageTitle, Panel, Stat, Table, td, th } from "@/components/admin/ui";

export const metadata = { title: "Content Publishing Centre" };

const n = (v: number | null | undefined) => (v == null ? "—" : v.toLocaleString("en-IN"));
const pct = (v: number | null | undefined) => (v == null ? "—" : `${(v * 100).toFixed(1)}%`);

const FILTERS = [
  ["all", "All content"],
  ["blogs", "Blogs"],
  ["landing", "Landing pages"],
  ["academy", "Academy"],
  ["software_embedded", "Software & Embedded"],
  ["industrial_ai", "Industrial AI"],
  ["published", "Recently published"],
  ["updated", "Recently updated"],
] as const;

const statusTone = (s: ContentRow["status"]): "ok" | "info" | "warn" | "bad" | "muted" => {
  switch (s) {
    case "Published": return "ok";
    case "Updated": return "info";
    case "Scheduled": return "warn";
    case "Failed": return "bad";
    default: return "muted";
  }
};

const pillarLabel = (p: string) =>
  p === "academy" ? "Academy" : p === "software_embedded" ? "Software & Embedded" : "Industrial AI";

export default async function ContentPublishingCentrePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requirePage("seo.view");
  const sp = await searchParams;
  const one = (k: string) => { const v = sp[k]; return Array.isArray(v) ? v[0] : v; };
  const filter = one("filter") ?? "all";
  const r = resolveRange({ range: one("range") ?? "28d", from: one("from"), to: one("to") });
  const data = await getPublishingCentreData(r.from, r.to, r.prevFrom, r.prevTo);

  const filtered = data.rows.filter((row) => {
    switch (filter) {
      case "blogs": return row.contentType === "Blog";
      case "landing": return row.contentType.includes("page") && row.contentType !== "SEO page update";
      case "academy": return row.pillar === "academy";
      case "software_embedded": return row.pillar === "software_embedded";
      case "industrial_ai": return row.pillar === "industrial_ai";
      case "published": return row.status === "Published";
      case "updated": return row.status === "Updated";
      default: return true;
    }
  });

  return (
    <div className="space-y-6">
      <PageTitle
        title="Content Publishing Centre"
        description={`Every blog and SEO page generated or updated by the autonomous engine, linked with real GA4 & Search Console metrics (${r.from} → ${r.to}). No manual approval queue — quality-passed content publishes automatically.`}
      >
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/dashboard" className="rounded-[10px] border border-line-strong bg-white px-3.5 py-2 text-xs font-medium text-navy-900 hover:bg-mist">
            ← SEO Overview
          </Link>
          <Link href="/admin/seo" className="rounded-[10px] bg-royal px-3.5 py-2 text-xs font-semibold text-white hover:bg-royal/90">
            SEO Automation
          </Link>
        </div>
      </PageTitle>

      {/* Summary KPIs */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Stat label="Total items" value={n(data.counts.total)} />
        <Stat label="Published" value={n(data.counts.published)} />
        <Stat label="Blogs" value={n(data.counts.blogs)} />
        <Stat label="Pages auto-updated" value={n(data.counts.updated)} />
        <Stat label="Blocked / failed" value={n(data.counts.failed)} />
      </div>

      {/* Filters */}
      <nav aria-label="Content filters" className="flex flex-wrap gap-1.5">
        {FILTERS.map(([k, l]) => (
          <Link
            key={k}
            href={`/admin/seo/publishing?filter=${k}&range=${r.preset}`}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
              filter === k ? "bg-navy-900 text-white" : "border border-line bg-white text-muted hover:text-navy-900"
            }`}
          >
            {l}
          </Link>
        ))}
      </nav>

      {/* Main Content Table */}
      <Panel title={`Content Inventory (${filtered.length})`}>
        {filtered.length ? (
          <Table className="min-w-[64rem]">
            <thead className="bg-mist">
              <tr>
                <th className={th}>Content</th>
                <th className={th}>Type / Pillar</th>
                <th className={th}>Keyword</th>
                <th className={th}>SEO / Words</th>
                <th className={th}>Status</th>
                <th className={th}>GSC (Clicks / Impr / CTR / Pos)</th>
                <th className={th}>GA4 (Views / Users)</th>
                <th className={th}>Published</th>
                <th className={th}>Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((row) => (
                <tr key={row.id} className="hover:bg-mist/40">
                  <td className={`${td} max-w-[16rem]`}>
                    <p className="font-semibold text-navy-900">{row.title}</p>
                    <p className="mt-0.5 truncate font-mono text-[11px] text-royal">{row.url}</p>
                    <p className="mt-1 line-clamp-2 text-[11px] text-muted">{row.recommendation}</p>
                  </td>
                  <td className={td}>
                    <p className="text-xs font-medium text-navy-900">{row.contentType}</p>
                    <Badge tone={row.pillar === "academy" ? "info" : "muted"}>{pillarLabel(row.pillar)}</Badge>
                  </td>
                  <td className={`${td} text-xs text-muted`}>{row.targetKeyword ?? "—"}</td>
                  <td className={`${td} text-xs`}>
                    <p>{row.seoScore != null ? `${row.seoScore}/100` : "—"}</p>
                    <p className="text-subtle">{row.wordCount != null ? `${row.wordCount} words` : "—"}</p>
                  </td>
                  <td className={td}>
                    <Badge tone={statusTone(row.status)}>{row.status}</Badge>
                  </td>
                  <td className={`${td} text-xs whitespace-nowrap`}>
                    {data.hasGsc ? (
                      <>
                        <p><strong>{n(row.clicks)}</strong> / {n(row.impressions)}</p>
                        <p className="text-muted">{pct(row.ctr)} · {row.position != null ? row.position.toFixed(1) : "—"}</p>
                      </>
                    ) : (
                      <span className="text-subtle">Not synced</span>
                    )}
                  </td>
                  <td className={`${td} text-xs whitespace-nowrap`}>
                    {data.hasGa4 ? (
                      <>
                        <p>{n(row.views)} views</p>
                        <p className="text-muted">{n(row.users)} users</p>
                      </>
                    ) : (
                      <span className="text-subtle">Not synced</span>
                    )}
                  </td>
                  <td className={`${td} text-xs whitespace-nowrap text-muted`}>{row.publishedAtIst}</td>
                  <td className={td}>
                    <div className="flex flex-col gap-1 text-xs">
                      <Link href={row.url} target="_blank" className="inline-flex items-center gap-1 font-medium text-royal hover:underline">
                        View live <ExternalLink className="size-3" aria-hidden />
                      </Link>
                      <Link href={row.editUrl} className="inline-flex items-center gap-1 text-muted hover:text-navy-900">
                        <PenLine className="size-3" aria-hidden /> Edit
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <p className="text-sm text-muted">No content matches this filter yet.</p>
        )}
      </Panel>

      {/* Content Performance Leaderboards */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Top Performing Articles" description="Ranked by organic clicks, then page views.">
          {data.leaderboards.top10.length ? (
            <ul className="divide-y divide-line text-sm">
              {data.leaderboards.top10.map((a, idx) => (
                <li key={a.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <span className="mr-2 text-xs font-semibold text-subtle">#{idx + 1}</span>
                    <Link href={a.url} target="_blank" className="font-medium text-navy-900 hover:text-royal hover:underline">
                      {a.title}
                    </Link>
                  </div>
                  <span className="shrink-0 text-xs text-muted">
                    {n(a.clicks)} clicks · {n(a.views)} views
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">No published articles with synced performance data yet.</p>
          )}
        </Panel>

        <Panel title="Opportunities & Alerts" description="Articles with high impressions/low CTR, traffic shifts, or enquiries.">
          <div className="space-y-4 text-xs">
            <div>
              <p className="mb-1 flex items-center gap-1 font-semibold text-success">
                <TrendingUp className="size-3.5" aria-hidden /> Gaining Traffic ({data.leaderboards.gaining.length})
              </p>
              {data.leaderboards.gaining.length ? (
                <ul className="space-y-1 text-muted">
                  {data.leaderboards.gaining.map((a) => (
                    <li key={a.id}>{a.title} — <strong className="text-success">+{((a.trafficGrowth ?? 0) * 100).toFixed(0)}%</strong></li>
                  ))}
                </ul>
              ) : <p className="text-subtle">No data available.</p>}
            </div>

            <div>
              <p className="mb-1 flex items-center gap-1 font-semibold text-danger">
                <TrendingDown className="size-3.5" aria-hidden /> Losing Traffic ({data.leaderboards.losing.length})
              </p>
              {data.leaderboards.losing.length ? (
                <ul className="space-y-1 text-muted">
                  {data.leaderboards.losing.map((a) => (
                    <li key={a.id}>{a.title} — <strong className="text-danger">{((a.trafficGrowth ?? 0) * 100).toFixed(0)}%</strong></li>
                  ))}
                </ul>
              ) : <p className="text-subtle">No declining articles detected.</p>}
            </div>

            <div>
              <p className="mb-1 flex items-center gap-1 font-semibold text-[#9a6200]">
                <AlertTriangle className="size-3.5" aria-hidden /> High Impressions, Low CTR ({data.leaderboards.lowCtr.length})
              </p>
              {data.leaderboards.lowCtr.length ? (
                <ul className="space-y-1 text-muted">
                  {data.leaderboards.lowCtr.map((a) => (
                    <li key={a.id}>{a.title} — {n(a.impressions)} impr. · {pct(a.ctr)} CTR</li>
                  ))}
                </ul>
              ) : <p className="text-subtle">No low-CTR articles detected.</p>}
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}
