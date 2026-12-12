import Link from "next/link";
import { requirePage } from "@/lib/auth/session";
import { xrPerformance } from "@/lib/seo/xr-performance";
import { PROGRAMME_PRIORITY } from "@/lib/seo/programme-priority";
import { PILLARS } from "@/lib/seo/pillars";
import { workflows } from "@/lib/services/jobs/scheduler";
import { getAutopilotConfig } from "@/lib/seo/autopilot-config";
import { Badge, NotConnected, PageTitle, Panel, Stat, Table, td, th } from "@/components/admin/ui";

export const metadata = { title: "AR / VR / XR programme" };
const n = (v: number) => v.toLocaleString("en-IN");
const pct = (v: number | null) => (v === null ? "—" : `${(v * 100).toFixed(1)}%`);
const pos = (v: number | null) => (v === null ? "—" : v.toFixed(1));
const when = (d?: Date | string | null) => (d ? `${new Date(d).toISOString().slice(0, 16).replace("T", " ")} UTC` : "never");
const delta = (a: number, b: number) => (b ? `${a >= b ? "+" : ""}${(((a - b) / b) * 100).toFixed(0)}% vs previous period` : "no previous-period data");

export default async function XrProgrammeSeoPage() {
  await requirePage("seo.view");
  const [x, autopilot] = await Promise.all([xrPerformance(28), getAutopilotConfig()]);
  const contentJobs = workflows.filter((w) => ["content_gap_analysis", "draft_articles", "keyword_maintenance", "gsc_sync", "ga4_sync"].includes(w.key));
  return (
    <>
      <PageTitle title="AR / VR / XR programme" description={`Search, traffic, enquiries and content for ${x.path} over the last ${x.days} days. Every figure comes from synced Search Console and GA4 data or from this site's own records; nothing is estimated.`} />

      <section className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Summary" data-xr-summary>
        <Stat label="Clicks (page)" value={x.search.hasData ? n(x.search.clicks) : undefined} unavailable={x.search.hasData ? undefined : "No Search Console data for this page yet"} sub={x.search.hasData ? delta(x.search.clicks, x.search.prev.clicks) : undefined} />
        <Stat label="Impressions (page)" value={x.search.hasData ? n(x.search.impressions) : undefined} unavailable={x.search.hasData ? undefined : "No Search Console data for this page yet"} sub={x.search.hasData ? `CTR ${pct(x.search.ctr)} · position ${pos(x.search.position)}` : undefined} />
        <Stat label="Landing sessions (GA4)" value={x.landing.hasData ? n(x.landing.sessions) : undefined} unavailable={x.landing.hasData ? undefined : "No GA4 sessions recorded for this page yet"} sub={x.landing.hasData ? `${n(x.landing.organicSessions)} organic · ${delta(x.landing.sessions, x.landing.prevSessions)}` : undefined} />
        <Stat label="Programme enquiries" value={n(x.enquiries.count)} sub={`${delta(x.enquiries.count, x.enquiries.prev)}${x.enquiries.byChannel.length ? ` · ${x.enquiries.byChannel.map((c) => `${c.channel} ${c.count}`).join(", ")}` : ""}`} />
      </section>

      <Panel title="Data freshness and page content" className="mb-4">
        <dl className="grid gap-3 text-sm sm:grid-cols-3" data-xr-sync>
          <div><dt className="text-xs text-muted">Search Console last sync</dt><dd>{when(x.sync.gsc?.at)}{x.sync.gsc?.error ? <Badge tone="bad">error</Badge> : null}</dd></div>
          <div><dt className="text-xs text-muted">GA4 last sync</dt><dd>{when(x.sync.ga4?.at)}{x.sync.ga4?.error ? <Badge tone="bad">error</Badge> : null}</dd></div>
          <div><dt className="text-xs text-muted">Page content (CMS)</dt><dd>{x.cms ? <><Badge tone={x.cms.status === "PUBLISHED" ? "ok" : "warn"}>{x.cms.status}</Badge> <Link className="text-royal" href={`/admin/cms/programme/${x.cms.id}`}>edit</Link></> : <>Built-in text · <Link className="text-royal" href="/admin/cms/programme">create an editable copy</Link></>}</dd></div>
        </dl>
      </Panel>

      <Panel title="Target keywords" description="The programme's primary keywords plus every tracked keyword in its cluster. Figures are Search Console results for the exact query on any page of the site." className="mb-4">
        {!x.search.hasData && <div className="mb-3"><NotConnected what="Search Console data" hint="Connect Search Console and run the sync; the programme page is new, so it can take weeks before Google shows impressions for it." /></div>}
        <Table><thead><tr><th className={th}>Keyword</th><th className={th}>Clicks</th><th className={th}>Impressions</th><th className={th}>CTR</th><th className={th}>Position</th><th className={th}>Landing</th><th className={th}>Tracked</th></tr></thead>
          <tbody>{x.keywords.map((k) => (
            <tr key={k.term} className="border-t border-line" data-xr-keyword={k.term}><td className={td}>{k.term}</td><td className={td}>{n(k.clicks)}</td><td className={td}>{n(k.impressions)}</td><td className={td}>{pct(k.ctr)}</td><td className={td}>{pos(k.position)}</td><td className={td}>{k.impressions ? (k.ranksOnProgramme ? <Badge tone="ok">programme page</Badge> : <Badge tone="warn">other page</Badge>) : "—"}</td><td className={td}>{k.tracked ? <Badge tone="ok">P{k.priority ?? "—"} · {k.status}</Badge> : <Badge tone="muted">not yet (seeded by keyword maintenance)</Badge>}</td></tr>
          ))}</tbody></Table>
      </Panel>

      <Panel title="Queries that show the programme page" className="mb-4">
        {x.topQueries.length ? <Table><thead><tr><th className={th}>Query</th><th className={th}>Clicks</th><th className={th}>Impressions</th><th className={th}>CTR</th><th className={th}>Position</th></tr></thead>
          <tbody>{x.topQueries.map((q) => <tr key={q.query} className="border-t border-line"><td className={td}>{q.query}</td><td className={td}>{n(q.clicks)}</td><td className={td}>{n(q.impressions)}</td><td className={td}>{pct(q.ctr)}</td><td className={td}>{pos(q.position)}</td></tr>)}</tbody></Table>
          : <p className="text-sm text-muted" data-empty="queries">No Search Console queries recorded for this page yet.</p>}
      </Panel>

      <Panel title="Supporting articles" description="Planned by the existing content-gap job (at most two programme topics per run). Articles go through the same briefing, drafting and quality checks as every other article." className="mb-4">
        <p className="mb-3 text-sm" data-xr-plans>Content plan: {Object.keys(x.articles.plans).length ? Object.entries(x.articles.plans).map(([s, c]) => `${c} ${s.toLowerCase()}`).join(" · ") : "no topics planned yet"} · Drafts: {x.articles.drafts.length} · Published: {x.articles.published.length}</p>
        {x.articles.published.length ? <Table><thead><tr><th className={th}>Article</th><th className={th}>Published</th><th className={th}>Clicks</th><th className={th}>Impressions</th><th className={th}>Position</th><th className={th}>Sessions</th></tr></thead>
          <tbody>{x.articles.published.map((a) => <tr key={a.slug} className="border-t border-line"><td className={td}><a className="text-royal" href={a.path}>{a.title}</a></td><td className={td}>{a.publishedAt ? a.publishedAt.toISOString().slice(0, 10) : "—"}</td><td className={td}>{n(a.search.clicks)}</td><td className={td}>{n(a.search.impressions)}</td><td className={td}>{pos(a.search.position)}</td><td className={td}>{n(a.sessions)}</td></tr>)}</tbody></Table>
          : <p className="text-sm text-muted">No programme articles published yet.</p>}
      </Panel>

      <Panel title="Priorities and schedule" description="How this programme sits in the existing SEO engine. There is no separate scheduler for it. Workflow times are UTC, as configured in Automations.">
        <div className="grid gap-6 text-sm lg:grid-cols-3">
          <div><h3 className="font-medium">Business pillars</h3><ul className="mt-2 list-disc pl-5">{PILLARS.map((p) => <li key={p.key}>{p.name} · {p.priorityLabel}</li>)}</ul></div>
          <div><h3 className="font-medium">Academy programme priority</h3><ol className="mt-2 list-decimal pl-5" data-xr-priority>{PROGRAMME_PRIORITY.map((p) => <li key={p.slug}>{p.name}</li>)}</ol></div>
          <div><h3 className="font-medium">Schedules that serve it</h3><ul className="mt-2 list-disc pl-5" data-xr-schedule>
            <li>SEO campaign autopilot: {String(autopilot.morningHourIst).padStart(2, "0")}:00 and {String(autopilot.nightHourIst).padStart(2, "0")}:00 IST · {autopilot.enabled && !autopilot.paused && !autopilot.emergencyStopped ? "enabled" : "not running"} · auto-publish {autopilot.autoPublish ? "on (safety and quality checks must pass)" : "off"}</li>{contentJobs.map((w) => <li key={w.key}>{w.label}: {w.cadence === "INTERVAL" ? `every ${w.everyMinutes} min` : `${w.cadence.toLowerCase()}${w.hour != null ? ` at ${String(w.hour).padStart(2, "0")}:00` : ""}`}</li>)}</ul></div>
        </div>
      </Panel>
    </>
  );
}
