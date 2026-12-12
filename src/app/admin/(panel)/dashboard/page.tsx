import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, Minus, Sparkles, FileBarChart2, RefreshCw, AlertCircle, CheckCircle2, Clock } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { can, roleLabels, type Role } from "@/lib/auth/permissions";
import { db } from "@/lib/prisma";
import { asDate, change, dateList, DAY, resolveRange } from "@/lib/analytics/range";
import { bucketOf } from "@/lib/analytics/channels";
import { indexingReport } from "@/lib/seo/indexing";
import { getAutopilotConfig } from "@/lib/seo/autopilot-config";
import { formatIst, nextIstSlot } from "@/lib/seo/ist-schedule";
import { generateSeoInsights } from "@/lib/seo/ai-insights";
import { googleMeta } from "@/lib/integrations/google/google";
import { Badge, PageTitle, Panel, Table, td, th, fieldCls, labelCls } from "@/components/admin/ui";
import { ActionForm, Submit } from "@/components/admin/forms";
import { syncNow } from "../analytics/actions";
import { SearchPerformanceChart, TrafficOverviewChart, TrafficSourcesDonut } from "@/components/analytics/seo-overview-charts";

export const metadata = { title: "SEO Overview & Analytics" };

const n = (v: number | null | undefined, d = 0) => (v == null ? "—" : v.toLocaleString("en-IN", { maximumFractionDigits: d }));
const pctStr = (v: number | null | undefined) => (v == null ? "—" : `${(v * 100).toFixed(2)}%`);
const fmtSec = (s: number | null | undefined) =>
  s == null ? "—" : s >= 60 ? `${Math.floor(s / 60)}m ${Math.round(s % 60)}s` : `${Math.round(s)}s`;
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

const DATE_PRESETS = [
  ["today", "Today"],
  ["7d", "Last 7 days"],
  ["28d", "Last 28 days"],
  ["30d", "Last 30 days"],
  ["90d", "Last 90 days"],
] as const;

function MetricCard({
  label,
  value,
  prev,
  delta,
  tooltip,
  invertDelta,
  unavailable,
}: {
  label: string;
  value?: string;
  prev?: string;
  delta?: number | null;
  tooltip: string;
  invertDelta?: boolean;
  unavailable?: string;
}) {
  const up = delta != null && delta > 0.0005;
  const down = delta != null && delta < -0.0005;
  const good = invertDelta ? down : up;
  const bad = invertDelta ? up : down;
  const Icon = up ? ArrowUpRight : down ? ArrowDownRight : Minus;

  return (
    <div
      title={tooltip}
      className="rounded-[var(--radius-md)] border border-line bg-white p-4 shadow-[0_1px_2px_rgba(11,27,77,0.03)] transition hover:border-royal/30 hover:shadow-sm"
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-semibold tracking-wide text-muted uppercase">{label}</p>
        {delta != null && !unavailable && (
          <span className={`inline-flex shrink-0 items-center gap-0.5 text-xs font-semibold ${good ? "text-success" : bad ? "text-danger" : "text-muted"}`}>
            <Icon className="size-3.5" aria-hidden />
            {up ? "+" : ""}{(delta * 100).toFixed(1)}%
          </span>
        )}
      </div>
      {unavailable ? (
        <p className="mt-2 text-xs text-subtle">{unavailable}</p>
      ) : (
        <>
          <p className="mt-1.5 font-display text-2xl font-semibold tracking-tight text-navy-900">{value}</p>
          <p className="mt-1 text-[11px] text-subtle">Prev: {prev ?? "No data"}</p>
        </>
      )}
    </div>
  );
}

export default async function Dashboard({ searchParams }: PageProps<"/admin/dashboard">) {
  const user = await requireUser();
  const role = user.role as Role;
  const canSync = can(role, "analytics.manage");
  const sp = await searchParams;
  const one = (k: string) => { const v = sp[k]; return Array.isArray(v) ? v[0] : v; };

  const r = resolveRange({ range: one("range") ?? "28d", from: one("from"), to: one("to") });
  const fromD = asDate(r.from), toD = asDate(r.to);
  const pFromD = asDate(r.prevFrom), pToD = asDate(r.prevTo);
  const ltTo = new Date(toD.getTime() + DAY);
  const ltPTo = new Date(pToD.getTime() + DAY);
  const dates = dateList(r.from, r.to);

  const [
    gaCur,
    gaPrev,
    gaChannels,
    gaEvents,
    gaPages,
    gscCur,
    gscPrev,
    gscTopPages,
    gscTopQueries,
    leadsCur,
    leadsPrev,
    ix,
    autopilot,
    latestCampaign,
    lastOkCampaign,
    lastFailCampaign,
    publishedBlogs,
    improvedPages,
    integrations,
    meta,
    insights,
  ] = await Promise.all([
    db().ga4Daily.findMany({ where: { date: { gte: fromD, lte: toD } }, orderBy: { date: "asc" } }).catch(() => []),
    db().ga4Daily.findMany({ where: { date: { gte: pFromD, lte: pToD } } }).catch(() => []),
    db().ga4Dim.groupBy({ by: ["key"], where: { kind: "channel", date: { gte: fromD, lte: toD } }, _sum: { sessions: true } }).catch(() => []),
    db().ga4Dim.groupBy({ by: ["key"], where: { kind: "event", date: { gte: fromD, lte: toD } }, _sum: { events: true } }).catch(() => []),
    db().ga4Page.groupBy({ by: ["page"], where: { date: { gte: fromD, lte: toD } }, _sum: { views: true, users: true, engagementSec: true }, orderBy: { _sum: { views: "desc" } }, take: 10 }).catch(() => []),
    db().gscDaily.findMany({ where: { date: { gte: fromD, lte: toD } }, orderBy: { date: "asc" } }).catch(() => []),
    db().gscDaily.findMany({ where: { date: { gte: pFromD, lte: pToD } } }).catch(() => []),
    db().gscRow.groupBy({ by: ["page"], where: { date: { gte: fromD, lte: toD } }, _sum: { clicks: true, impressions: true }, _avg: { position: true }, orderBy: { _sum: { clicks: "desc" } }, take: 10 }).catch(() => []),
    db().gscRow.groupBy({ by: ["query"], where: { date: { gte: fromD, lte: toD } }, _sum: { clicks: true, impressions: true }, _avg: { position: true }, orderBy: { _sum: { clicks: "desc" } }, take: 10 }).catch(() => []),
    db().lead.findMany({ where: { createdAt: { gte: fromD, lt: ltTo } }, select: { kind: true, channel: true } }).catch(() => []),
    db().lead.count({ where: { createdAt: { gte: pFromD, lt: ltPTo } } }).catch(() => 0),
    indexingReport().catch(() => null),
    getAutopilotConfig(),
    db().seoCampaign.findFirst({ orderBy: { createdAt: "desc" }, include: { _count: { select: { tasks: true } }, tasks: { where: { status: "SUCCEEDED" }, select: { id: true } } } }).catch(() => null),
    db().seoCampaign.findFirst({ where: { status: "COMPLETED" }, orderBy: { finishedAt: "desc" }, select: { finishedAt: true } }).catch(() => null),
    db().seoCampaign.findFirst({ where: { status: "FAILED" }, orderBy: { finishedAt: "desc" }, select: { finishedAt: true } }).catch(() => null),
    db().article.count({ where: { status: "PUBLISHED" } }).catch(() => 0),
    db().seoCampaignDraft.count({ where: { contentType: "landing_improvement", approvalStatus: "PUBLISHED" } }).catch(() => 0),
    db().integration.findMany().catch(() => []),
    googleMeta().catch(() => ({ gscSite: null, ga4Property: null, ga4Name: null } as { gscSite?: string | null; ga4Property?: string | null; ga4Name?: string | null })),
    generateSeoInsights(r.from, r.to, false),
  ]);

  // GA4 rollups
  const hasGa = gaCur.length > 0;
  const users = sum(gaCur.map((d) => d.users)), pUsers = sum(gaPrev.map((d) => d.users));
  const newUsers = sum(gaCur.map((d) => d.newUsers)), pNewUsers = sum(gaPrev.map((d) => d.newUsers));
  const sessions = sum(gaCur.map((d) => d.sessions)), pSessions = sum(gaPrev.map((d) => d.sessions));
  const organic = sum(gaCur.map((d) => d.organicSessions)), pOrganic = sum(gaPrev.map((d) => d.organicSessions));
  const engaged = sum(gaCur.map((d) => d.engagedSessions)), pEngaged = sum(gaPrev.map((d) => d.engagedSessions));
  const keyEvents = sum(gaCur.map((d) => d.keyEvents)), pKeyEvents = sum(gaPrev.map((d) => d.keyEvents));
  const engRate = sessions > 0 ? engaged / sessions : null;
  const pEngRate = pSessions > 0 ? pEngaged / pSessions : null;
  const totalEngSec = sum(gaPages.map((p) => Number(p._sum.engagementSec ?? 0)));
  const totalPageUsers = sum(gaPages.map((p) => Number(p._sum.users ?? 0)));
  const avgEngTime = totalPageUsers > 0 ? totalEngSec / totalPageUsers : null;

  const eventCount = (k: string) => gaEvents.find((e) => e.key === k)?._sum.events ?? 0;
  const waClicks = eventCount("whatsapp_click");
  const phoneClicks = eventCount("phone_click");

  // GSC rollups
  const hasGsc = gscCur.length > 0;
  const clicks = sum(gscCur.map((d) => d.clicks)), pClicks = sum(gscPrev.map((d) => d.clicks));
  const impr = sum(gscCur.map((d) => d.impressions)), pImpr = sum(gscPrev.map((d) => d.impressions));
  const ctr = impr > 0 ? clicks / impr : null;
  const pCtr = pImpr > 0 ? pClicks / pImpr : null;
  const pos = impr > 0 ? sum(gscCur.map((d) => d.position * d.impressions)) / impr : null;
  const pPos = pImpr > 0 ? sum(gscPrev.map((d) => d.position * d.impressions)) / pImpr : null;

  // Daily series for charts
  const gaByDay = new Map(gaCur.map((d) => [d.date.toISOString().slice(0, 10), d]));
  const gscByDay = new Map(gscCur.map((d) => [d.date.toISOString().slice(0, 10), d]));
  const usersSeries = dates.map((d) => gaByDay.get(d)?.users ?? 0);
  const sessionsSeries = dates.map((d) => gaByDay.get(d)?.sessions ?? 0);
  const organicSeries = dates.map((d) => gaByDay.get(d)?.organicSessions ?? 0);
  const clicksSeries = dates.map((d) => gscByDay.get(d)?.clicks ?? 0);
  const imprSeries = dates.map((d) => gscByDay.get(d)?.impressions ?? 0);

  // Donut channel buckets
  const chMap = new Map<string, number>();
  for (const c of gaChannels) {
    const b = bucketOf(c.key);
    const label = b === "organic" ? "Organic Search" : b === "direct" ? "Direct" : b === "referral" ? "Referral" : b === "social" ? "Organic Social" : b === "paid" ? "Paid" : "Other";
    chMap.set(label, (chMap.get(label) ?? 0) + Number(c._sum.sessions ?? 0));
  }
  const channelItems = [...chMap].map(([key, value]) => ({ key, value })).sort((a, b) => b.value - a.value);

  // Merge Top Pages (GA4 + GSC)
  const gscPageMap = new Map(gscTopPages.map((p) => [p.page.replace(/^https?:\/\/[^/]+/, "") || "/", p]));
  const topPagesRows = (gaPages.length ? gaPages.map((p) => p.page) : gscTopPages.map((p) => p.page.replace(/^https?:\/\/[^/]+/, "") || "/"))
    .filter((v, i, a) => a.indexOf(v) === i)
    .slice(0, 10)
    .map((path) => {
      const ga = gaPages.find((x) => x.page === path);
      const gs = gscPageMap.get(path);
      const c = gs?._sum.clicks ?? null;
      const im = gs?._sum.impressions ?? null;
      return {
        path,
        views: ga?._sum.views ?? null,
        users: ga?._sum.users ?? null,
        clicks: c,
        impressions: im,
        ctr: c != null && im ? c / im : null,
        position: gs?._avg.position ?? null,
      };
    });

  // Integration statuses
  const ga4Int = integrations.find((i) => i.key === "ga4");
  const gscInt = integrations.find((i) => i.key === "gsc");
  const nextSlot = nextIstSlot(new Date(), autopilot.morningHourIst, autopilot.nightHourIst);

  const counsellingLeads = leadsCur.filter((l) => /counselling|academy/i.test(l.kind)).length;

  return (
    <div className="space-y-6">
      <PageTitle
        title="SEO Overview & Analytics"
        description={`Live performance for cognicsa.com · ${user.name} (${roleLabels[role]}). Showing measured data only — unavailable metrics are never estimated.`}
      >
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/seo/publishing" className="inline-flex h-9 items-center rounded-[10px] border border-line-strong bg-white px-3.5 text-xs font-medium text-navy-900 hover:bg-mist">
            Publishing Centre
          </Link>
          <Link href="/admin/seo" className="inline-flex h-9 items-center rounded-[10px] bg-royal px-3.5 text-xs font-semibold text-white hover:bg-royal/90">
            SEO Automation
          </Link>
        </div>
      </PageTitle>

      {/* Date Filter Bar */}
      <div className="flex flex-wrap items-end justify-between gap-3 rounded-[var(--radius-md)] border border-line bg-white p-3.5 shadow-[0_1px_2px_rgba(11,27,77,0.03)]">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Date range">
          {DATE_PRESETS.map(([k, l]) => (
            <Link
              key={k}
              href={`/admin/dashboard?range=${k}`}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                r.preset === k ? "bg-navy-900 text-white" : "bg-cloud text-muted hover:text-navy-900"
              }`}
            >
              {l}
            </Link>
          ))}
        </div>
        <form action="/admin/dashboard" className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="range" value="custom" />
          <label>
            <span className={labelCls}>From</span>
            <input type="date" name="from" defaultValue={r.from} max={new Date().toISOString().slice(0, 10)} className={`${fieldCls} h-8 w-auto text-xs`} required />
          </label>
          <label>
            <span className={labelCls}>To</span>
            <input type="date" name="to" defaultValue={r.to} max={new Date().toISOString().slice(0, 10)} className={`${fieldCls} h-8 w-auto text-xs`} required />
          </label>
          <button className="h-8 rounded-full border border-line-strong px-3.5 text-xs font-medium hover:border-navy-900">Apply</button>
        </form>
        <p className="w-full text-[11px] text-subtle">
          Reporting period: <strong className="text-navy-900">{r.from} → {r.to}</strong> · compared with {r.prevFrom} → {r.prevTo}
        </p>
      </div>

      {/* GA4 Metrics Grid */}
      <section aria-label="Google Analytics 4 metrics">
        <h2 className="mb-3 font-display text-sm font-semibold tracking-wide text-navy-900 uppercase">Google Analytics 4</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <MetricCard label="Total Users" value={n(users)} prev={hasGa ? n(pUsers) : undefined} delta={hasGa ? change(users, pUsers) : null} unavailable={!hasGa ? "Not configured" : undefined} tooltip="Sum of daily GA4 users for consenting visitors." />
          <MetricCard label="New Users" value={n(newUsers)} prev={hasGa ? n(pNewUsers) : undefined} delta={hasGa ? change(newUsers, pNewUsers) : null} unavailable={!hasGa ? "Not configured" : undefined} tooltip="First-time users recorded by GA4." />
          <MetricCard label="Sessions" value={n(sessions)} prev={hasGa ? n(pSessions) : undefined} delta={hasGa ? change(sessions, pSessions) : null} unavailable={!hasGa ? "Not configured" : undefined} tooltip="Total visits recorded by GA4." />
          <MetricCard label="Organic Sessions" value={n(organic)} prev={hasGa ? n(pOrganic) : undefined} delta={hasGa ? change(organic, pOrganic) : null} unavailable={!hasGa ? "Not configured" : undefined} tooltip="Visits originating from organic search engines." />
          <MetricCard label="Engaged Sessions" value={n(engaged)} prev={hasGa ? n(pEngaged) : undefined} delta={hasGa ? change(engaged, pEngaged) : null} unavailable={!hasGa ? "Not configured" : undefined} tooltip="Sessions lasting ≥10s, with a key event, or ≥2 page views." />
          <MetricCard label="Engagement Rate" value={pctStr(engRate)} prev={pEngRate != null ? pctStr(pEngRate) : undefined} delta={engRate != null && pEngRate != null ? change(engRate, pEngRate) : null} unavailable={!hasGa ? "Not configured" : undefined} tooltip="Engaged sessions divided by total sessions." />
          <MetricCard label="Avg Engagement Time" value={fmtSec(avgEngTime)} unavailable={!hasGa || avgEngTime == null ? "No data available" : undefined} tooltip="Average active engagement seconds per user across top pages." />
          <MetricCard label="Total Conversions" value={n(keyEvents)} prev={hasGa ? n(pKeyEvents) : undefined} delta={hasGa ? change(keyEvents, pKeyEvents) : null} unavailable={!hasGa ? "Not configured" : undefined} tooltip="GA4 key events recorded during the period." />
          <MetricCard label="Enquiry Submissions" value={n(leadsCur.length)} prev={n(leadsPrev)} delta={change(leadsCur.length, leadsPrev)} tooltip="Website enquiry form submissions recorded in PostgreSQL." />
          <MetricCard label="WhatsApp Clicks" value={n(waClicks)} unavailable={!hasGa ? "Not configured" : undefined} tooltip="GA4 whatsapp_click events recorded (only when configured)." />
        </div>
      </section>

      {/* Search Console Metrics Grid */}
      <section aria-label="Google Search Console metrics">
        <h2 className="mb-3 font-display text-sm font-semibold tracking-wide text-navy-900 uppercase">Google Search Console</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <MetricCard label="Total Clicks" value={n(clicks)} prev={hasGsc ? n(pClicks) : undefined} delta={hasGsc ? change(clicks, pClicks) : null} unavailable={!hasGsc ? "Not configured" : undefined} tooltip="Organic clicks from Google Search." />
          <MetricCard label="Total Impressions" value={n(impr)} prev={hasGsc ? n(pImpr) : undefined} delta={hasGsc ? change(impr, pImpr) : null} unavailable={!hasGsc ? "Not configured" : undefined} tooltip="How often cognicsa.com appeared in Google Search results." />
          <MetricCard label="Average CTR" value={pctStr(ctr)} prev={pCtr != null ? pctStr(pCtr) : undefined} delta={ctr != null && pCtr != null ? change(ctr, pCtr) : null} unavailable={!hasGsc ? "Not configured" : undefined} tooltip="Clicks divided by impressions." />
          <MetricCard label="Average Position" value={pos != null ? pos.toFixed(1) : "—"} prev={pPos != null ? pPos.toFixed(1) : undefined} delta={pos != null && pPos != null ? change(pos, pPos) : null} invertDelta unavailable={!hasGsc ? "Not configured" : undefined} tooltip="Impression-weighted average Google ranking position (lower is better)." />
          <MetricCard label="Indexed Pages" value={ix ? `${ix.indexed} / ${ix.total}` : "—"} unavailable={!ix ? "Not inspected" : undefined} tooltip="URLs confirmed indexed by Google URL Inspection." />
          <MetricCard label="Indexing Issues" value={ix ? n(ix.notIndexed) : "—"} unavailable={!ix ? "Not inspected" : undefined} tooltip="URLs reported as not indexed by Google URL Inspection." />
        </div>
      </section>

      {/* Interactive Charts Row */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Website Traffic Overview" description="Toggle Users, Sessions, and Organic sessions.">
          <TrafficOverviewChart labels={dates} users={usersSeries} sessions={sessionsSeries} organic={organicSeries} hasGa={hasGa} />
        </Panel>
        <Panel title="Google Search Performance" description="Switch between Clicks and Impressions.">
          <SearchPerformanceChart labels={dates} clicks={clicksSeries} impressions={imprSeries} hasGsc={hasGsc} />
        </Panel>
      </div>

      {/* Donut + Conversions + Automation Status Row */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Organic Traffic Sources" description="Actual GA4 channel grouping.">
          <TrafficSourcesDonut items={channelItems} hasGa={hasGa && channelItems.length > 0} />
        </Panel>

        <Panel title="Conversions" description="Recorded website enquiries & tracked GA4 events.">
          <dl className="divide-y divide-line text-sm">
            <div className="flex justify-between py-2"><dt className="text-muted">Form submissions</dt><dd className="font-semibold text-navy-900">{n(leadsCur.length)}</dd></div>
            <div className="flex justify-between py-2"><dt className="text-muted">Counselling / Academy enquiries</dt><dd className="font-semibold text-navy-900">{n(counsellingLeads)}</dd></div>
            <div className="flex justify-between py-2"><dt className="text-muted">WhatsApp clicks (GA4)</dt><dd className="font-semibold text-navy-900">{hasGa ? n(waClicks) : "Not configured"}</dd></div>
            <div className="flex justify-between py-2"><dt className="text-muted">Phone clicks (GA4)</dt><dd className="font-semibold text-navy-900">{hasGa ? n(phoneClicks) : "Not configured"}</dd></div>
            <div className="flex justify-between py-2"><dt className="text-muted">Total GA4 key events</dt><dd className="font-semibold text-navy-900">{hasGa ? n(keyEvents) : "Not configured"}</dd></div>
          </dl>
        </Panel>

        <Panel title="SEO Automation Control" description="Twice daily: 09:00 AM IST & 09:00 PM IST.">
          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-muted">Status</span>
              <Badge tone={autopilot.emergencyStopped ? "bad" : autopilot.enabled && !autopilot.paused ? "ok" : "warn"}>
                {autopilot.emergencyStopped ? "EMERGENCY STOPPED" : autopilot.paused ? "PAUSED" : autopilot.enabled ? "ENABLED" : "DISABLED"}
              </Badge>
            </div>
            <div className="flex justify-between"><span className="text-muted">Next run</span><strong className="text-navy-900">{autopilot.enabled && !autopilot.paused ? nextSlot.labelIst : "Paused / Off"}</strong></div>
            <div className="flex justify-between"><span className="text-muted">Last successful run</span><span className="text-navy-900">{lastOkCampaign?.finishedAt ? formatIst(lastOkCampaign.finishedAt) : "—"}</span></div>
            <div className="flex justify-between"><span className="text-muted">Last failed run</span><span className="text-navy-900">{lastFailCampaign?.finishedAt ? formatIst(lastFailCampaign.finishedAt) : "None"}</span></div>
            <div className="flex justify-between"><span className="text-muted">Tasks completed (last run)</span><strong className="text-navy-900">{latestCampaign ? `${latestCampaign.tasks.length}/${latestCampaign._count.tasks}` : "—"}</strong></div>
            <div className="flex justify-between"><span className="text-muted">Published blogs / Improved pages</span><strong className="text-navy-900">{publishedBlogs} / {improvedPages}</strong></div>
            <div className="flex flex-wrap gap-2 pt-2">
              <Link href="/admin/seo" className="rounded-[8px] bg-royal px-3 py-1.5 font-semibold text-white hover:bg-royal/90">Manage Automation →</Link>
              <Link href="/admin/seo/activity" className="rounded-[8px] border border-line-strong px-3 py-1.5 font-medium text-navy-900 hover:bg-mist">Activity Log</Link>
            </div>
          </div>
        </Panel>
      </div>

      {/* Top Pages & Top Queries Tables */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Top Performing Pages" description="Combined GA4 & Search Console metrics.">
          {topPagesRows.length ? (
            <Table>
              <thead className="bg-mist">
                <tr>
                  <th className={th}>Page URL</th>
                  <th className={th}>Views</th>
                  <th className={th}>Users</th>
                  <th className={th}>Clicks</th>
                  <th className={th}>Impr.</th>
                  <th className={th}>Pos.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {topPagesRows.map((p) => (
                  <tr key={p.path}>
                    <td className={`${td} max-w-[14rem] truncate font-mono text-xs text-royal`}>{p.path}</td>
                    <td className={td}>{n(p.views)}</td>
                    <td className={td}>{n(p.users)}</td>
                    <td className={td}>{n(p.clicks)}</td>
                    <td className={td}>{n(p.impressions)}</td>
                    <td className={td}>{p.position != null ? p.position.toFixed(1) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          ) : (
            <p className="text-sm text-muted">No page-level analytics synced for this period.</p>
          )}
        </Panel>

        <Panel title="Top Search Queries" description="From Google Search Console.">
          {gscTopQueries.length ? (
            <Table>
              <thead className="bg-mist">
                <tr>
                  <th className={th}>Keyword</th>
                  <th className={th}>Clicks</th>
                  <th className={th}>Impr.</th>
                  <th className={th}>CTR</th>
                  <th className={th}>Pos.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {gscTopQueries.map((q) => {
                  const c = q._sum.clicks ?? 0, im = q._sum.impressions ?? 0;
                  return (
                    <tr key={q.query}>
                      <td className={`${td} font-medium text-navy-900`}>{q.query}</td>
                      <td className={td}>{n(c)}</td>
                      <td className={td}>{n(im)}</td>
                      <td className={td}>{im ? `${((c / im) * 100).toFixed(1)}%` : "—"}</td>
                      <td className={td}>{q._avg.position != null ? q._avg.position.toFixed(1) : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          ) : (
            <p className="text-sm text-muted">No Search Console queries synced for this period.</p>
          )}
        </Panel>
      </div>

      {/* Google Integration Status + AI Insights */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Google Integration Status" description="OAuth credentials stay strictly server-side.">
          <div className="space-y-3 text-sm">
            {[
              { label: "Google Analytics 4", prop: (meta as { ga4Property?: string | null }).ga4Property, row: ga4Int, syncKey: "ga4" },
              { label: "Google Search Console", prop: (meta as { gscSite?: string | null }).gscSite, row: gscInt, syncKey: "gsc" },
            ].map((item) => {
              const connected = Boolean(item.prop);
              const hasErr = Boolean(item.row?.lastError);
              return (
                <div key={item.syncKey} className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-line p-3.5">
                  <div>
                    <div className="flex items-center gap-2">
                      {connected && !hasErr ? <CheckCircle2 className="size-4 text-success" aria-hidden /> : hasErr ? <AlertCircle className="size-4 text-danger" aria-hidden /> : <Clock className="size-4 text-subtle" aria-hidden />}
                      <strong className="text-navy-900">{item.label}</strong>
                      <Badge tone={connected && !hasErr ? "ok" : hasErr ? "bad" : "muted"}>
                        {connected ? (hasErr ? "Error" : "Connected") : "Disconnected"}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      Property: {item.prop ?? "Not selected"} · Last sync: {item.row?.lastSyncAt ? formatIst(item.row.lastSyncAt) : "Never"}
                    </p>
                    {hasErr && <p className="mt-1 text-xs text-danger">{item.row?.lastError}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    {canSync && connected && (
                      <ActionForm action={syncNow}>
                        <input type="hidden" name="which" value={item.syncKey} />
                        <Submit variant="secondary" pendingText="Syncing…">
                          <RefreshCw className="mr-1 size-3.5" aria-hidden /> Sync now
                        </Submit>
                      </ActionForm>
                    )}
                    <Link href="/admin/settings/integrations" className="text-xs font-medium text-royal hover:underline">
                      {connected ? "Manage" : "Connect →"}
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>

        <Panel
          title="AI SEO Insights"
          description={`${insights.providerLabel} · Period: ${insights.period}`}
          action={<Link href="/admin/seo/reports" className="inline-flex items-center gap-1 text-xs font-medium text-royal hover:underline"><FileBarChart2 className="size-3.5" aria-hidden /> Export PDF/CSV</Link>}
        >
          <ul className="space-y-3">
            {insights.insights.map((ins, i) => (
              <li key={i} className="rounded-[10px] border border-line bg-mist/40 p-3 text-xs">
                <p className="flex items-center gap-1.5 font-semibold text-navy-900">
                  <Sparkles className="size-3.5 text-royal" aria-hidden />
                  {ins.title}
                </p>
                <p className="mt-1 text-muted">{ins.detail}</p>
                <p className="mt-1 font-mono text-[10px] text-subtle">Evidence: {ins.evidence}</p>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
