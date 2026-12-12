import Link from "next/link";
import { requirePage } from "@/lib/auth/session";
import { overview } from "@/lib/seo/dashboard";
import { indexingReport, lastHostCheck } from "@/lib/seo/indexing";
import { Badge, NotConnected, PageTitle, Panel, Sparkline, Stat, Table, td, th } from "@/components/admin/ui";

const n = (v: number) => v.toLocaleString("en-IN");
const delta = (a: number, b: number) => (b ? `${a >= b ? "+" : ""}${(((a - b) / b) * 100).toFixed(0)}% vs previous 28 days` : "No previous period to compare");

export default async function Overview({ searchParams }: PageProps<"/admin/seo">) {
  await requirePage("seo.view");
  const [o, ix, host] = await Promise.all([overview(), indexingReport(), lastHostCheck()]);
  const denied = (await searchParams).denied;
  const sev = o.audit?.bySeverity ?? {};
  return (
    <>
      {denied && <p role="alert" className="mb-4 rounded-[10px] border border-line-strong bg-[#fff4de] p-3 text-sm">Your role does not have access to that section.</p>}
      <PageTitle title="SEO overview" description={`Live figures for ${o.siteUrl}. Anything shown as unavailable is not connected yet — nothing here is estimated.`} />

      <Panel title="Brand visibility & indexing health" description="From Google's own URL Inspection answers and the live host check." className="mb-4" action={<Link href="/admin/seo/visibility" className="text-sm font-medium text-royal hover:underline">Open Visibility &amp; brand →</Link>}>
        <dl className="grid gap-3 text-sm sm:grid-cols-4" data-visibility-card>
          <div><dt className="text-xs text-muted">Indexed per Google</dt><dd>{ix.indexed} of {ix.total}</dd></div>
          <div><dt className="text-xs text-muted">Not indexed</dt><dd>{ix.notIndexed}</dd></div>
          <div><dt className="text-xs text-muted">Not inspected yet</dt><dd>{ix.notChecked}</dd></div>
          <div><dt className="text-xs text-muted">Host / sitemap check</dt><dd>{host ? (host.problems.length ? <Badge tone="bad">{host.problems.length} problem(s)</Badge> : <Badge tone="ok">consistent</Badge>) : <Badge tone="muted">not run</Badge>}</dd></div>
        </dl>
      </Panel>

      <Panel title="AR / VR / XR & Spatial Computing programme" description="New high-priority Academy programme (after the AI Finishing School): target keywords, page traffic, enquiries and supporting articles." className="mb-4" action={<Link href="/admin/seo/programmes" className="text-sm font-medium text-royal hover:underline" data-xr-card>Open programme performance →</Link>}>
        <p className="text-sm text-muted">Figures come from synced Search Console and GA4 data and the site&apos;s own enquiry records.</p>
      </Panel>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {o.gsc ? (<>
          <Stat label="Organic clicks (28d)" value={n(o.gsc.clicks)} sub={delta(o.gsc.clicks, o.gsc.pClicks)} />
          <Stat label="Impressions (28d)" value={n(o.gsc.impressions)} sub={delta(o.gsc.impressions, o.gsc.pImpr)} />
          <Stat label="Average CTR" value={`${(o.gsc.ctr * 100).toFixed(2)}%`} />
          <Stat label="Average position" value={o.gsc.position.toFixed(1)} />
        </>) : (<>
          {["Organic clicks", "Impressions", "Average CTR", "Average position"].map((l) => <Stat key={l} label={l} unavailable="Search Console not connected" />)}
        </>)}
        {o.ga4 ? (<>
          <Stat label="Organic sessions (28d)" value={n(o.ga4.organic)} sub={`${n(o.ga4.sessions)} sessions in total`} />
          <Stat label="Key events (28d)" value={n(o.ga4.keyEvents)} sub="As defined in GA4" />
        </>) : (<>
          <Stat label="Organic sessions" unavailable="GA4 not connected" />
          <Stat label="Key events" unavailable="GA4 not connected" />
        </>)}
        <Stat label="Published articles" value={o.published.cms + o.published.static} sub="On the website blog (/blog)" />
        <Stat label="Waiting for review" value={o.pendingAi} sub="AI drafts (never auto-published)" />
      </div>

      {o.gsc && o.gsc.series.length > 1 && (
        <Panel title="Clicks, last 28 days" className="mt-4"><Sparkline values={o.gsc.series.map((s) => s.clicks)} /></Panel>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel title="Top queries" description="Search Console, last 28 days.">
          {o.topQueries.length ? (
            <Table><thead><tr><th className={th}>Query</th><th className={th}>Clicks</th><th className={th}>Impr.</th><th className={th}>Pos.</th></tr></thead>
              <tbody className="divide-y divide-line">{o.topQueries.map((q) => <tr key={q.query}><td className={td}>{q.query}</td><td className={td}>{n(q.clicks)}</td><td className={td}>{n(q.impressions)}</td><td className={td}>{q.position.toFixed(1)}</td></tr>)}</tbody></Table>
          ) : <NotConnected what="Query data" hint="Connect Search Console under Integrations and run a sync." />}
        </Panel>
        <Panel title="Top pages" description="Search Console, last 28 days.">
          {o.topPages.length ? (
            <Table><thead><tr><th className={th}>Page</th><th className={th}>Clicks</th><th className={th}>Impr.</th><th className={th}>Pos.</th></tr></thead>
              <tbody className="divide-y divide-line">{o.topPages.map((q) => <tr key={q.page}><td className={`${td} break-all`}>{q.page}</td><td className={td}>{n(q.clicks)}</td><td className={td}>{n(q.impressions)}</td><td className={td}>{q.position.toFixed(1)}</td></tr>)}</tbody></Table>
          ) : <NotConnected what="Page data" />}
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Panel title="Needs your attention">
          <ul className="space-y-2 text-sm">
            <li><Link className="text-royal hover:underline" href="/admin/seo/content">{o.pendingAi} article draft(s) awaiting approval</Link></li>
            <li><Link className="text-royal hover:underline" href="/admin/seo/links">{o.pendingLinks} internal link suggestion(s)</Link></li>
            <li><Link className="text-royal hover:underline" href="/admin/seo/optimizer">{o.pendingFixes} page fix proposal(s)</Link></li>
            <li><Link className="text-royal hover:underline" href="/admin/seo/keywords">{o.keywordOpportunities} new keyword(s), {o.plannedTopics} planned topic(s)</Link></li>
            <li className={o.failedJobs7d ? "text-danger" : ""}><Link className="hover:underline" href="/admin/seo/automations">{o.failedJobs7d} failed job(s) in 7 days</Link></li>
          </ul>
        </Panel>
        <Panel title="Technical health" description={o.audit ? `Last crawl ${o.audit.at.toISOString().slice(0, 16).replace("T", " ")} UTC · ${o.audit.pages} pages` : undefined}>
          {o.audit ? (
            <div className="flex flex-wrap gap-2">{["CRITICAL", "HIGH", "MEDIUM", "LOW"].map((s) => <Badge key={s} tone={s === "CRITICAL" ? "bad" : s === "HIGH" ? "warn" : s === "MEDIUM" ? "info" : "muted"}>{sev[s] ?? 0} {s.toLowerCase()}</Badge>)}</div>
          ) : <NotConnected what="Audit results" hint="Run a crawl from Site audit." />}
        </Panel>
        <Panel title="AI usage this month">
          {o.ai.configured ? (
            <p className="text-sm text-muted">{n(o.ai.usage.calls)} calls · {n(o.ai.usage.tokens)} tokens · {o.ai.usage.unpriced ? `cost known only for priced models (${o.ai.usage.cost.toFixed(2)} USD)` : `${o.ai.usage.cost.toFixed(2)} USD`}{o.ai.limitUsd ? ` of ${o.ai.limitUsd} USD limit` : ""}</p>
          ) : <NotConnected what="AI usage" hint="Add a provider key under AI control centre." />}
        </Panel>
      </div>

      <Panel title="Pages losing traffic" description="Pages whose clicks dropped by 20% or more versus the previous 28 days (needs 5+ earlier clicks)." className="mt-4">
        {o.declining.length ? (
          <Table><thead><tr><th className={th}>Page</th><th className={th}>Before</th><th className={th}>Now</th></tr></thead><tbody className="divide-y divide-line">{o.declining.map((d) => <tr key={d.page}><td className={`${td} break-all`}>{d.page}</td><td className={td}>{d.before}</td><td className={td}>{d.after}</td></tr>)}</tbody></Table>
        ) : <p className="text-sm text-muted">None identified yet. This is computed by the “Identify declining pages” automation from synced Search Console data.</p>}
      </Panel>

      <Panel title="Integrations" className="mt-4">
        <ul className="grid gap-2 sm:grid-cols-2 text-sm">
          {o.integrations.map((i) => (
            <li key={i.key} className="flex items-center justify-between gap-3 rounded-[10px] border border-line px-3 py-2">
              <span>{i.label}</span>
              {!i.connected ? <Badge>Not connected</Badge> : i.ok === false ? <Badge tone="bad">Error</Badge> : <Badge tone="ok">Connected</Badge>}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm"><Link href="/admin/seo/integrations" className="text-royal hover:underline">Manage integrations →</Link></p>
      </Panel>
    </>
  );
}
