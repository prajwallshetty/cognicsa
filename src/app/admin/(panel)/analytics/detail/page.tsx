import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requirePage } from "@/lib/auth/session";
import { resolveRange } from "@/lib/analytics/range";
import { pageDetail } from "@/lib/analytics/data";
import { Badge, NotConnected, PageTitle, Panel, Table, td, th } from "@/components/admin/ui";
import { LineChart } from "@/components/analytics/charts";
import { Empty, nf, pctOf, secs } from "@/components/analytics/viz";

export const metadata = { title: "Page analytics" };

export default async function PageDetail({ searchParams }: PageProps<"/admin/analytics/detail">) {
  await requirePage("analytics.view");
  const sp = await searchParams;
  const one = (k: string) => { const v = sp[k]; return Array.isArray(v) ? v[0] : v; };
  const path = (one("path") ?? "").slice(0, 300);
  if (!path.startsWith("/")) return <Empty title="Choose a page from the page performance table" />;
  const r = resolveRange({ range: one("range"), from: one("from"), to: one("to") });
  const d = await pageDetail(path, r.from, r.to);
  const back = `/admin/analytics?tab=pages&range=${r.preset}${r.preset === "custom" ? `&from=${r.from}&to=${r.to}` : ""}`;
  const t = d.totals;
  return (
    <>
      <Link href={back} className="mb-3 inline-flex items-center gap-1 text-sm text-royal hover:underline"><ArrowLeft className="size-4" aria-hidden />All pages</Link>
      <PageTitle title={d.title ?? path} description={`${path} · ${r.from} → ${r.to}${d.type ? ` · ${d.type}` : ""}`} />
      {!d.hasGa && <div className="mb-4"><NotConnected what="GA4 figures for this page" hint="No GA4 data for this page in the range." /></div>}
      {!d.hasGsc && <div className="mb-4"><NotConnected what="Search Console figures for this page" hint="No Search Console data for this page in the range." /></div>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-detail>
        {([["Views (GA4)", d.hasGa ? nf(t.views) : "n/a"], ["Visitors (GA4)", d.hasGa ? nf(t.users) : "n/a"], ["Avg engagement", d.hasGa ? secs(t.engagementSec) : "n/a"], ["Engagement rate", d.hasGa ? pctOf(t.engagementRate) : "n/a"], ["Organic clicks (GSC)", d.hasGsc ? nf(t.clicks) : "n/a"], ["Impressions (GSC)", d.hasGsc ? nf(t.impressions) : "n/a"], ["Enquiries from this page", nf(d.leads.total)], ["Reached counselling+", nf(d.leads.qualified)]] as [string, string][]).map(([l, v]) => <div key={l} className="rounded-[var(--radius-md)] border border-line bg-white p-4"><p className="text-xs font-medium tracking-wide text-muted uppercase">{l}</p><p className="mt-1 font-display text-2xl font-semibold text-navy-900">{v}</p></div>)}
      </div>
      <Panel title="Views and visitors (GA4)" className="mt-4"><LineChart labels={d.dates} series={[{ name: "Views", values: d.views }, { name: "Visitors", values: d.users, color: "#17a2b8" }]} /></Panel>
      <Panel title="Organic clicks and impressions (Search Console)" className="mt-4"><LineChart labels={d.dates} series={[{ name: "Clicks", values: d.clicks }, { name: "Impressions", values: d.impressions, color: "#9aa5c4" }]} /></Panel>
      <Panel title="Search queries bringing people here" className="mt-4">
        {d.queries.length ? <Table><thead className="bg-mist"><tr><th className={th}>Query</th><th className={`${th} text-right`}>Clicks</th><th className={`${th} text-right`}>Impressions</th><th className={`${th} text-right`}>Position</th></tr></thead><tbody className="divide-y divide-line">{d.queries.map((x) => <tr key={x.query}><td className={td}>{x.query}</td><td className={`${td} text-right`}>{nf(x.clicks)}</td><td className={`${td} text-right`}>{nf(x.impressions)}</td><td className={`${td} text-right`}>{x.position == null ? "—" : x.position.toFixed(1)}</td></tr>)}</tbody></Table> : <Empty title="No query data for this page" />}
      </Panel>
      {d.actions.length > 0 && <Panel title="SEO Engine actions for this page" className="mt-4"><ul className="divide-y divide-line text-sm">{d.actions.map((a) => <li key={a.id} className="flex items-center justify-between gap-3 py-2"><span>{a.title}</span><Badge>{a.status}</Badge></li>)}</ul><Link className="mt-2 inline-block text-sm text-royal hover:underline" href="/admin/seo/growth/queue">Open the action queue</Link></Panel>}
    </>
  );
}
