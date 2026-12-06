import Link from "next/link";
import { ActionForm, Submit } from "@/components/admin/forms";
import { Badge, NotConnected, Panel, Table, fieldCls, labelCls, td, th } from "@/components/admin/ui";
import { BarChart, LineChart } from "@/components/analytics/charts";
import { DataTable, type Row } from "@/components/analytics/data-table";
import { LiveVisitors } from "@/components/analytics/live";
import { UtmBuilder } from "@/components/analytics/utm-builder";
import { Delta, Donut, Empty, Funnel, HBar, KpiCard, nf, pctOf } from "@/components/analytics/viz";
import { activityData, channelSeries, courseData, enquiryData, overviewKpis, pagesData, seoData, sourceData, trafficData, type Connection } from "@/lib/analytics/data";
import { reportKinds } from "@/lib/analytics/reports";
import { bucketLabels } from "@/lib/analytics/channels";
import type { Range } from "@/lib/analytics/range";
import type { Res } from "@/lib/admin-action";
import { updateLeadStatus } from "./actions";

const q = (r: Range, extra = "") => `range=${r.preset}${r.preset === "custom" ? `&from=${r.from}&to=${r.to}` : ""}${extra}`;
const label = (b: string) => (bucketLabels as Record<string, string>)[b] ?? b;
const day = (iso: string) => iso.slice(0, 16).replace("T", " ");

export function ConnectionBar({ c, canSync, syncAction }: { c: Connection; canSync: boolean; syncAction: (p: Res, fd: FormData) => Promise<Res> }) {
  const chip = (name: string, x: { lastSyncAt: string | null; error: string | null; from: string | null; to: string | null }, selected: boolean) => (
    <div className="rounded-[10px] border border-line bg-white px-3 py-2 text-xs" data-conn={name}>
      <p className="flex items-center gap-2"><strong className="text-navy-900">{name}</strong>{!selected ? <Badge tone="warn">Not connected</Badge> : x.error ? <Badge tone="bad">Sync error</Badge> : x.lastSyncAt ? <Badge tone="ok">Connected</Badge> : <Badge tone="warn">Never synced</Badge>}</p>
      <p className="mt-1 text-muted">{x.lastSyncAt ? `Report data synced ${day(x.lastSyncAt)} UTC` : "No report sync yet"}{x.from && x.to ? ` · covers ${x.from} → ${x.to}` : ""}</p>
      {x.error && <p className="mt-1 text-danger">Last error: {x.error}</p>}
    </div>
  );
  return (
    <div className="mb-5 space-y-3">
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {chip("Google Analytics 4", c.ga4, c.ga4.selected)}{chip("Search Console", c.gsc, c.gsc.selected)}
        <div className="rounded-[10px] border border-line bg-white px-3 py-2 text-xs"><p className="font-semibold text-navy-900">Enquiries &amp; admissions</p><p className="mt-1 text-muted">Read live from the Academy database — no sync needed.</p></div>
      </div>
      {!c.googleConnected && <NotConnected what="Google data" hint="Connect Google under Integrations to see traffic and search figures. Enquiry figures below are real and unaffected." />}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="max-w-3xl text-xs text-muted">Charts and tables are <strong>periodically synced reports</strong> (GA4 and Search Console are refreshed by the daily automation or by “Sync now”). Only the Live tab reads GA4 Realtime. GA4 counts only visitors who accepted analytics cookies, so visitor figures are lower bounds; Search Console clicks are a different measure and are never mixed with GA4 sessions.</p>
        {canSync && (
          <ActionForm action={syncAction} className="flex items-center gap-2">
            <label><span className="sr-only">Days to pull</span><select name="days" className={`${fieldCls} w-auto`} defaultValue="28"><option value="28">Last 28 days</option><option value="90">Back-fill 90 days</option><option value="180">Back-fill 180 days</option><option value="480">Back-fill 16 months</option></select></label>
            <Submit pendingText="Syncing…">Sync now</Submit>
          </ActionForm>
        )}
      </div>
    </div>
  );
}

export async function Overview({ r }: { r: Range }) {
  const [kpis, cs, cur, prev, enq, pages, seo, courses, src] = await Promise.all([
    overviewKpis(r.from, r.to, r.prevFrom, r.prevTo), channelSeries(r.from, r.to), trafficData(r.from, r.to), trafficData(r.prevFrom, r.prevTo),
    enquiryData(r.from, r.to), pagesData(r.from, r.to), seoData(r.from, r.to, r.prevFrom, r.prevTo), courseData(r.from, r.to), sourceData(r.from, r.to),
  ]);
  const seriesFor: Record<string, number[]> = { organic: cs.series.organic, direct: cs.series.direct, referral: cs.series.referral, social: cs.series.social };
  const topPage = pages.rows.find((p) => p.views > 0), topCourse = [...courses.rows].sort((a, b) => b.views - a.views)[0];
  const topChannel = [...src.rows].sort((a, b) => b.enquiries - a.enquiries)[0];
  const k = (key: string) => kpis.find((x) => x.key === key)!;
  const glance: [string, React.ReactNode][] = [
    ["How many people are visiting?", k("visitors").unavailable ? `Unavailable — ${k("visitors").unavailable}` : <>{nf(k("visitors").value)} visits{k("unique").value != null && <> from {nf(k("unique").value)} unique visitors</>} <Delta change={k("visitors").change} /></>],
    ["Where are they coming from?", src.hasGa && src.rows.some((x) => x.sessions) ? src.rows.filter((x) => x.sessions).slice(0, 3).map((x) => `${label(x.key)} ${nf(x.sessions)}`).join(" · ") : "Unavailable — channel breakdown not synced"],
    ["Which pages perform best?", topPage ? `${topPage.title} (${nf(topPage.views)} views)` : "Unavailable — no GA4 page data"],
    ["Which courses attract most attention?", topCourse && topCourse.views > 0 ? `${topCourse.name} (${nf(topCourse.views)} page views)` : "Unavailable — no course page data"],
    ["How is organic SEO growing?", seo.hasGsc ? <>{nf(seo.current.clicks)} Search Console clicks <Delta change={seo.prevHas && seo.previous.clicks ? (seo.current.clicks - seo.previous.clicks) / seo.previous.clicks : null} /></> : "No Search Console data for this range"],
    ["How many visitors contact us?", <>{nf(enq.total)} enquiries ({nf(enq.unique)} unique people)</>],
    ["Which channels generate enquiries?", topChannel && topChannel.enquiries ? `${label(topChannel.key)} — ${topChannel.enquiries} enquiries, ${topChannel.qualified} reached counselling` : "No enquiries in this range"],
    ["How many enquiries become admissions?", enq.unique ? `${enq.byStatus.ADMITTED} admitted of ${enq.unique} (${pctOf(enq.admissionRate)}) — depends on staff updating status` : "No enquiries in this range"],
  ];
  return (
    <>
      <Panel title="At a glance" description={`${r.label} (${r.from} → ${r.to}) compared with ${r.prevFrom} → ${r.prevTo}`} className="mb-4">
        <dl className="grid gap-x-8 gap-y-3 md:grid-cols-2">{glance.map(([a, b]) => <div key={a}><dt className="text-xs font-medium text-muted">{a}</dt><dd className="text-sm font-medium text-navy-900">{b}</dd></div>)}</dl>
      </Panel>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-kpis>{kpis.map((x) => <KpiCard key={x.key} k={x} series={seriesFor[x.key]} />)}</div>
      <Panel title="Visits: this period vs previous period" className="mt-4" description="Day-by-day sessions aligned by position in the range. Hover for exact values.">
        <LineChart labels={cur.dates} series={[{ name: `${r.from} → ${r.to}`, values: cur.sessions }, { name: `${r.prevFrom} → ${r.prevTo}`, values: prev.sessions.slice(0, cur.dates.length), color: "#9aa5c4" }]} empty="No GA4 sessions in this range." />
      </Panel>
    </>
  );
}

export function Live() {
  return <Panel title="Live visitors" description="Real-time activity from GA4 Realtime. This panel is the only part of the page that is live; everything else is a synced report."><LiveVisitors /></Panel>;
}

export async function Traffic({ r }: { r: Range }) {
  const t = await trafficData(r.from, r.to);
  if (!t.hasGa) return <NotConnected what="Traffic analytics" hint="No GA4 data exists for this range. Connect GA4 under Integrations and run “Sync now”." />;
  const bucketItems = Object.entries(t.buckets).map(([key, value]) => ({ key: label(key), value })).sort((a, b) => b.value - a.value);
  const cs = t.channelSeries;
  return (
    <div className="space-y-4">
      <Panel title="Visitors and page views by day"><LineChart labels={t.dates} series={[{ name: "Visits (sessions)", values: t.sessions }, { name: "Users", values: t.users }, { name: "Page views", values: t.views, color: "#17a2b8" }]} /></Panel>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Weekly visits" description="Weeks start on Monday; partial weeks at the range edges are lower."><BarChart items={t.weekly.map((w) => ({ label: w.key, value: w.sessions }))} /></Panel>
        <Panel title="Monthly visits"><BarChart items={t.monthly.map((w) => ({ label: w.key, value: w.sessions }))} color="#0b1b4d" /></Panel>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="New vs returning visitors" description="Sessions by GA4 “new vs returning”.">{t.visitor.rows ? <Donut label="New vs returning" items={[{ key: "New", value: t.visitor.new }, { key: "Returning", value: t.visitor.returning }]} /> : <Empty title="Not synced yet">Run “Sync now” to pull the new/returning breakdown.</Empty>}</Panel>
        <Panel title="Organic vs paid" description="Search-engine traffic against paid campaigns (GA4 channel groups).">{t.channels.length ? <Donut label="Organic vs paid" items={[{ key: "Organic search", value: t.paidOrganic.organic }, { key: "Paid", value: t.paidOrganic.paid }]} /> : <Empty title="Not synced yet" />}</Panel>
        <Panel title="Traffic source distribution">{bucketItems.length ? <Donut label="Traffic sources" items={bucketItems} /> : <Empty title="Not synced yet">Run “Sync now” to pull channel data.</Empty>}</Panel>
        <Panel title="Device distribution">{t.devices.length ? <Donut label="Devices" items={t.devices.map((d) => ({ key: d.key, value: d.sessions }))} /> : <Empty title="Not synced yet" />}</Panel>
        <Panel title="Top countries (visits)">{t.countries.length ? <HBar items={t.countries.map((c) => ({ key: c.key, value: c.sessions }))} /> : <Empty title="No country data" />}</Panel>
        <Panel title="Top cities (visits)">{t.cities.length ? <HBar items={t.cities.map((c) => ({ key: c.key, value: c.sessions }))} /> : <Empty title="No city data" >GA4 only reports cities when it has enough consenting visitors.</Empty>}</Panel>
      </div>
      <Panel title="Traffic channels over time" description="Daily visits by channel bucket."><LineChart area={false} labels={cs.dates} series={Object.entries(cs.series).filter(([, v]) => v.some(Boolean)).map(([k, v]) => ({ name: label(k), values: v }))} empty="No channel data synced for this range." /></Panel>
    </div>
  );
}

export async function Pages({ r }: { r: Range }) {
  const p = await pagesData(r.from, r.to);
  if (!p.rows.length) return <Empty title="No page data in this range">Pages appear once GA4 or Search Console data has been synced for the range.</Empty>;
  const rows: Row[] = p.rows.map((x) => ({ id: x.path, href: `/admin/analytics/detail?path=${encodeURIComponent(x.path)}&${q(r)}`, group: x.type, path: x.path, title: x.title, views: p.hasGa ? x.views : null, users: p.hasGa ? x.users : null, engagementSec: x.engagementSec, engagementRate: x.engagementRate, clicks: x.clicks, impressions: x.impressions, ctr: x.ctr, position: x.position }));
  return (
    <Panel title="Page performance" description="Joins GA4 (views, visitors, engagement) and Search Console (organic clicks, impressions, CTR, position) by URL. Click a page for its detail view. Engagement rate is the opposite of bounce rate: 1 − engagement rate = bounce rate.">
      {!p.hasGa && <div className="mb-3"><NotConnected what="GA4 columns" hint="No GA4 page data in this range." /></div>}
      {!p.hasGsc && <div className="mb-3"><NotConnected what="Search Console columns" hint="No Search Console data in this range (it lags about three days)." /></div>}
      <DataTable searchKeys={["path", "title"]} filterLabel="All page types" rows={rows} columns={[
        { key: "path", label: "URL" }, { key: "title", label: "Title" }, { key: "views", label: "Views", fmt: "int", align: "right" }, { key: "users", label: "Visitors", fmt: "int", align: "right" },
        { key: "engagementSec", label: "Avg engagement", fmt: "sec", align: "right" }, { key: "engagementRate", label: "Engagement rate", fmt: "pct", align: "right" },
        { key: "clicks", label: "Organic clicks", fmt: "int", align: "right" }, { key: "impressions", label: "Impressions", fmt: "int", align: "right" }, { key: "ctr", label: "CTR", fmt: "pct2", align: "right" }, { key: "position", label: "Avg position", fmt: "dec1", align: "right" },
      ]} />
    </Panel>
  );
}

export async function Seo({ r }: { r: Range }) {
  const s = await seoData(r.from, r.to, r.prevFrom, r.prevTo);
  if (!s.hasGsc) return <NotConnected what="SEO analytics" hint="There is no Search Console data for this range. Search Console lags about three days, so Today and Yesterday are always empty; connect it under Integrations or pick a longer range." />;
  const c = s.current, p = s.previous;
  const chg = (a: number, b: number) => (s.prevHas && b > 0 ? (a - b) / b : null);
  const cards: [string, string, string, number | null, boolean?][] = [["Clicks", nf(c.clicks), nf(p.clicks), chg(c.clicks, p.clicks)], ["Impressions", nf(c.impressions), nf(p.impressions), chg(c.impressions, p.impressions)], ["Average CTR", pctOf(c.ctr, 2), pctOf(p.ctr, 2), c.ctr != null && p.ctr ? chg(c.ctr, p.ctr) : null], ["Average position", c.position == null ? "—" : c.position.toFixed(1), p.position == null ? "—" : p.position.toFixed(1), c.position != null && p.position ? chg(c.position, p.position) : null, true]];
  const qCols = [{ key: "query", label: "Query" }, { key: "clicks", label: "Clicks", fmt: "int" as const, align: "right" as const }, { key: "impressions", label: "Impressions", fmt: "int" as const, align: "right" as const }, { key: "ctr", label: "CTR", fmt: "pct2" as const, align: "right" as const }, { key: "position", label: "Position", fmt: "dec1" as const, align: "right" as const }];
  return (
    <div className="space-y-4">
      <p className="rounded-[10px] bg-royal-soft p-3 text-xs text-royal">Everything on this tab comes from <strong>Google Search Console</strong> only. Search clicks are not the same as GA4 sessions and are never added to them.</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{cards.map(([l, v, pv, ch, inv]) => <div key={l} className="rounded-[var(--radius-md)] border border-line bg-white p-4" data-seo={l}><p className="text-xs font-medium tracking-wide text-muted uppercase">{l}</p><div className="mt-1 flex items-baseline justify-between"><p className="font-display text-2xl font-semibold text-navy-900" data-value>{v}</p><Delta change={ch} invert={inv} /></div><p className="text-xs text-muted">Previous: {s.prevHas ? pv : "no data"}</p></div>)}</div>
      <Panel title="Clicks and impressions by day"><LineChart labels={c.dates} series={[{ name: "Clicks", values: c.clicksDay }, { name: "Impressions", values: c.imprDay, color: "#9aa5c4" }]} /></Panel>
      <Panel title="Top queries"><Table><thead className="bg-mist"><tr>{qCols.map((x) => <th key={x.key} className={`${th} ${x.align ? "text-right" : ""}`}>{x.label}</th>)}</tr></thead><tbody className="divide-y divide-line">{s.topQueries.map((x) => <tr key={x.query}><td className={td}>{x.query}</td><td className={`${td} text-right`}>{nf(x.clicks)}</td><td className={`${td} text-right`}>{nf(x.impressions)}</td><td className={`${td} text-right`}>{pctOf(x.ctr, 2)}</td><td className={`${td} text-right`}>{x.position == null ? "—" : x.position.toFixed(1)}</td></tr>)}</tbody></Table></Panel>
      <Panel title="Top landing pages (organic)"><Table><thead className="bg-mist"><tr><th className={th}>Page</th><th className={`${th} text-right`}>Clicks</th><th className={`${th} text-right`}>Impressions</th><th className={`${th} text-right`}>CTR</th><th className={`${th} text-right`}>Position</th></tr></thead><tbody className="divide-y divide-line">{s.topPages.map((x) => <tr key={x.path}><td className={td}><Link className="text-royal hover:underline" href={`/admin/analytics/detail?path=${encodeURIComponent(x.path)}&${q(r)}`}>{x.path}</Link></td><td className={`${td} text-right`}>{nf(x.clicks)}</td><td className={`${td} text-right`}>{nf(x.impressions)}</td><td className={`${td} text-right`}>{pctOf(x.ctr, 2)}</td><td className={`${td} text-right`}>{x.position == null ? "—" : x.position.toFixed(1)}</td></tr>)}</tbody></Table></Panel>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Rising queries" description="More clicks than the previous period (or new with real impressions)."><MiniQ rows={s.rising.map((x) => ({ query: x.query, now: x.clicks, was: x.prevClicks }))} empty="No clearly rising queries." /></Panel>
        <Panel title="Declining queries" description="Lost at least 30% of clicks vs the previous period."><MiniQ rows={s.declining.map((x) => ({ query: x.query, now: x.clicks, was: x.prevClicks }))} empty="No clearly declining queries." /></Panel>
      </div>
      <Panel title="Opportunities: high impressions, low CTR" description={`Rule-based, not a forecast: position ≤ 10, ≥ 100 impressions and CTR below half of the top-10 average (${pctOf(s.siteCtrTop10, 2)}). A better title/description may raise clicks.`}>
        {s.lowCtr.length ? <ul className="divide-y divide-line text-sm">{s.lowCtr.map((x) => <li key={x.query} className="flex flex-wrap justify-between gap-2 py-2"><span>{x.query}</span><span className="text-muted">{nf(x.impressions)} impressions · CTR {pctOf(x.ctr, 2)} · position {x.position?.toFixed(1)}</span></li>)}</ul> : <Empty title="No opportunities match the rule in this range" />}
      </Panel>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="By country (clicks)">{s.countries.length ? <HBar items={s.countries.map((x) => ({ key: x.key, value: x.clicks, sub: `${nf(x.impressions)} impr.` }))} /> : <Empty title="Not synced yet">Run “Sync now” to pull the country breakdown.</Empty>}</Panel>
        <Panel title="By device (clicks)">{s.devices.length ? <Donut label="Search devices" items={s.devices.map((x) => ({ key: x.key, value: x.clicks }))} /> : <Empty title="Not synced yet" />}</Panel>
      </div>
    </div>
  );
}
function MiniQ({ rows, empty }: { rows: { query: string; now: number; was: number }[]; empty: string }) {
  return rows.length ? <ul className="divide-y divide-line text-sm">{rows.map((x) => <li key={x.query} className="flex justify-between gap-3 py-2"><span>{x.query}</span><span className="text-muted">{x.was} → <strong className="text-navy-900">{x.now}</strong> clicks</span></li>)}</ul> : <Empty title={empty} />;
}

export async function Enquiries({ r, canManage }: { r: Range; canManage: boolean }) {
  const e = await enquiryData(r.from, r.to);
  const steps = e.funnel.map((f, i) => {
    const prevStep = e.funnel[i - 1];
    // A stage-to-stage rate is only shown when both stages come from comparable, recorded sources.
    const rate = prevStep && prevStep.value && f.value != null && i >= 3 ? Math.min(1, f.value / prevStep.value) : null;
    return { ...f, rate, rateNote: i === 1 ? "not comparable (different units)" : i === 2 ? "not shown: visitors are consent-limited sessions" : undefined };
  });
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-enq>
        {([["Submissions", e.total], ["Unique enquirers", e.unique], ["Repeat submissions", e.repeats], ["Academy programme enquiries", e.byKind.admissions], ["Workshop enquiries", e.byKind.workshop], ["Counselling requests", e.byKind.counselling], ["WhatsApp clicks (GA4)", e.whatsappClicks], ["Confirmed admissions", e.byStatus.ADMITTED]] as [string, number | null][]).map(([l, v]) => <div key={l} className="rounded-[var(--radius-md)] border border-line bg-white p-4"><p className="text-xs font-medium tracking-wide text-muted uppercase">{l}</p><p className="mt-1 font-display text-2xl font-semibold text-navy-900" data-value>{v == null ? "n/a" : nf(v)}</p></div>)}
        <div className="rounded-[var(--radius-md)] border border-line bg-white p-4"><p className="text-xs font-medium tracking-wide text-muted uppercase">Registrations</p><p className="mt-1 font-display text-2xl font-semibold text-navy-900" data-value>{nf(e.byStatus.REGISTERED + e.byStatus.ADMITTED)}</p></div>
        <div className="rounded-[var(--radius-md)] border border-line bg-white p-4"><p className="text-xs font-medium tracking-wide text-muted uppercase">Enquiry → admission</p><p className="mt-1 font-display text-2xl font-semibold text-navy-900" data-value>{pctOf(e.admissionRate)}</p></div>
      </div>
      <Panel title="How enquiries are counted" className="bg-mist">
        <ul className="list-disc space-y-1 pl-5 text-sm text-muted">
          <li>Every form submission is stored once and counted as one <strong>submission</strong>.</li>
          <li><strong>Unique enquirers</strong> merge submissions that share a phone number or e-mail (matched by a private keyed hash, never shown). Submissions with neither are counted individually. Repeat submissions = submissions − unique enquirers.</li>
          <li>Counselling, registration and admission counts come from the status staff set on each enquiry. They are by <em>enquiry date</em> — an enquiry made in this range that is admitted later still counts.</li>
          <li>WhatsApp clicks are taps on the button (GA4 event), not confirmed conversations, so they are not added to enquiries.</li>
        </ul>
      </Panel>
      <Panel title="Funnel" description="Stage rates are shown only between stages staff record (counselling → registration → admission). Visitor and course-page stages come from consent-limited GA4 and are different units, so no rate is computed from them.">
        <Funnel steps={steps} />
      </Panel>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="By course"><Breakdown rows={e.byCourse} /></Panel>
        <Panel title="By channel"><Breakdown rows={e.byChannel} labelFn={label} /></Panel>
      </div>
      <Panel title="Recent enquiries" description={canManage ? "Update the status as the enquiry progresses; this is what drives the funnel." : "Contact details are not shown here."}>
        {e.recent.length ? (
          <Table><thead className="bg-mist"><tr><th className={th}>Ref</th><th className={th}>Type</th><th className={th}>Course / page</th><th className={th}>Channel</th><th className={th}>Campaign</th><th className={th}>Received (UTC)</th><th className={th}>Status</th></tr></thead>
            <tbody className="divide-y divide-line">{e.recent.map((l) => <tr key={l.ref}><td className={`${td} font-mono text-xs`}>{l.ref}</td><td className={td}>{l.kind}</td><td className={td}>{l.course ?? l.page ?? "—"}</td><td className={td}>{label(l.channel)}</td><td className={td}>{l.campaign ?? "—"}</td><td className={td}>{day(l.createdAt)}</td>
              <td className={td}>{canManage ? <ActionForm action={updateLeadStatus} className="flex items-center gap-1"><input type="hidden" name="ref" value={l.ref} /><select name="status" defaultValue={l.status} className={`${fieldCls} w-auto`} aria-label={`Status of ${l.ref}`}>{["NEW", "COUNSELLING", "QUALIFIED", "REGISTERED", "ADMITTED", "LOST"].map((s) => <option key={s}>{s}</option>)}</select><Submit variant="secondary" className="h-8 px-3">Save</Submit></ActionForm> : <Badge>{l.status}</Badge>}</td></tr>)}</tbody></Table>
        ) : <Empty title="No enquiries in this range" />}
      </Panel>
    </div>
  );
}
function Breakdown({ rows, labelFn = (s: string) => s }: { rows: { key: string; enquiries: number; qualified: number; registrations: number; admissions: number }[]; labelFn?: (s: string) => string }) {
  if (!rows.length) return <Empty title="No enquiries in this range" />;
  return <Table><thead className="bg-mist"><tr><th className={th}>&nbsp;</th><th className={`${th} text-right`}>Enquiries</th><th className={`${th} text-right`}>Counselling+</th><th className={`${th} text-right`}>Reg.</th><th className={`${th} text-right`}>Adm.</th></tr></thead><tbody className="divide-y divide-line">{rows.map((x) => <tr key={x.key}><td className={td}>{labelFn(x.key)}</td><td className={`${td} text-right`}>{x.enquiries}</td><td className={`${td} text-right`}>{x.qualified}</td><td className={`${td} text-right`}>{x.registrations}</td><td className={`${td} text-right`}>{x.admissions}</td></tr>)}</tbody></Table>;
}

export async function Courses({ r }: { r: Range }) {
  const c = await courseData(r.from, r.to);
  const rows: Row[] = c.rows.map((x) => ({ id: x.path, href: `/admin/analytics/detail?path=${encodeURIComponent(x.path)}&${q(r)}`, group: x.kind === "course" ? "Programme" : x.kind === "workshop" ? "Workshop" : "Service", name: x.name, views: c.hasGa ? x.views : null, sessions: c.hasGa ? x.sessions : null, organicSessions: c.hasGa ? x.organicSessions : null, enquiries: x.enquiries, registrations: x.registrations, admissions: x.admissions, conversion: x.conversion }));
  return (
    <div className="space-y-4">
      <Panel title="Course and workshop performance" description="Only courses and workshops that exist on the website are listed. Enquiries are matched by the course chosen on the form or the page it was sent from; conversion = enquiries ÷ GA4 sessions of that page.">
        {!c.hasGa && <div className="mb-3"><NotConnected what="Course page visits" hint="No GA4 page data in this range." /></div>}
        <DataTable rows={rows} filterLabel="Courses & workshops" searchKeys={["name"]} columns={[{ key: "name", label: "Course" }, { key: "views", label: "Page views", fmt: "int", align: "right" }, { key: "sessions", label: "Sessions", fmt: "int", align: "right" }, { key: "organicSessions", label: "Organic sessions", fmt: "int", align: "right" }, { key: "enquiries", label: "Enquiries", fmt: "int", align: "right" }, { key: "registrations", label: "Registrations", fmt: "int", align: "right" }, { key: "admissions", label: "Admissions", fmt: "int", align: "right" }, { key: "conversion", label: "Enquiries / session", fmt: "pct2", align: "right" }]} />
        {c.unattributed > 0 && <p className="mt-2 text-xs text-muted">{c.unattributed} enquiries in this range are not tied to a specific course (general or counselling forms).</p>}
      </Panel>
      <Panel title="Enquiry sources by course" description="Channel recorded at the moment of enquiry (first-touch referrer or campaign tag).">
        <Table><thead className="bg-mist"><tr><th className={th}>Course</th>{["organic", "direct", "referral", "social", "paid", "other", "unknown"].map((b) => <th key={b} className={`${th} text-right`}>{label(b)}</th>)}</tr></thead><tbody className="divide-y divide-line">{c.rows.map((x) => <tr key={x.path}><td className={td}>{x.name}</td>{["organic", "direct", "referral", "social", "paid", "other", "unknown"].map((b) => <td key={b} className={`${td} text-right`}>{x.channels[b] ?? 0}</td>)}</tr>)}</tbody></Table>
      </Panel>
    </div>
  );
}

export async function Sources({ r, origin }: { r: Range; origin: string }) {
  const s = await sourceData(r.from, r.to);
  return (
    <div className="space-y-4">
      <Panel title="Channels and the enquiries they produce" description="Sessions are GA4 (consent-limited); enquiries and later stages are recorded by the Academy. “Qualified” = reached counselling or beyond.">
        {s.rows.length ? <Table><thead className="bg-mist"><tr><th className={th}>Channel</th><th className={`${th} text-right`}>Sessions</th><th className={`${th} text-right`}>Engagement rate</th><th className={`${th} text-right`}>Enquiries</th><th className={`${th} text-right`}>Qualified</th><th className={`${th} text-right`}>Admissions</th><th className={`${th} text-right`}>Enquiries / session</th></tr></thead>
          <tbody className="divide-y divide-line">{s.rows.map((x) => <tr key={x.key} data-channel={x.key}><td className={td}>{label(x.key)}</td><td className={`${td} text-right`}>{x.sessions == null ? "—" : nf(x.sessions)}</td><td className={`${td} text-right`}>{pctOf(x.engagementRate)}</td><td className={`${td} text-right`}>{x.enquiries}</td><td className={`${td} text-right`}>{x.qualified}</td><td className={`${td} text-right`}>{x.admissions}</td><td className={`${td} text-right`}>{pctOf(x.conversion, 2)}</td></tr>)}</tbody></Table> : <Empty title="No channel data in this range" />}
      </Panel>
      <Panel title="UTM campaigns" description={`Campaigns seen by GA4 (sessions) joined with enquiries that carried the same campaign tag. ${s.untaggedLeads} enquiries in this range had no campaign tag.`}>
        {s.campaigns.length ? <Table><thead className="bg-mist"><tr><th className={th}>Campaign</th><th className={th}>Source / medium</th><th className={`${th} text-right`}>Sessions</th><th className={`${th} text-right`}>Enquiries</th><th className={`${th} text-right`}>Qualified</th><th className={`${th} text-right`}>Admissions</th></tr></thead>
          <tbody className="divide-y divide-line">{s.campaigns.map((x) => <tr key={x.name} data-campaign={x.name}><td className={td}>{x.name}</td><td className={td}>{x.source}{x.medium ? ` / ${x.medium}` : ""}</td><td className={`${td} text-right`}>{nf(x.sessions)}</td><td className={`${td} text-right`}>{x.enquiries}</td><td className={`${td} text-right`}>{x.qualified}</td><td className={`${td} text-right`}>{x.admissions}</td></tr>)}</tbody></Table> : <Empty title="No tagged campaigns in this range">Add utm_source, utm_medium and utm_campaign to links you share. Use the link builder below.</Empty>}
      </Panel>
      <Panel title="Campaign link builder" description="Visitors landing with these tags are attributed in GA4 and on any enquiry they submit in the same visit."><UtmBuilder origin={origin} /></Panel>
    </div>
  );
}

export async function Activity({ r, showLogins }: { r: Range; showLogins: boolean }) {
  const a = await activityData(r.from, r.to);
  const rows = (list: typeof a.log) => <Table><thead className="bg-mist"><tr><th className={th}>Time (UTC)</th><th className={th}>User</th><th className={th}>Role</th><th className={th}>Action</th><th className={th}>Item</th></tr></thead><tbody className="divide-y divide-line">{list.map((l, i) => <tr key={i}><td className={td}>{day(l.at)}</td><td className={td}>{l.email ?? "system"}</td><td className={td}>{l.role ?? "—"}</td><td className={`${td} font-mono text-xs`}>{l.action}</td><td className={td}>{l.entity ?? ""}</td></tr>)}</tbody></Table>;
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-activity>{a.cards.map((c) => <div key={c.key} className="rounded-[var(--radius-md)] border border-line bg-white p-4"><p className="text-xs font-medium tracking-wide text-muted uppercase">{c.label}</p>{c.value == null ? <p className="mt-2 text-sm text-subtle">Not tracked</p> : <p className="mt-1 font-display text-2xl font-semibold text-navy-900" data-value>{nf(c.value)}</p>}{c.note && <p className="mt-1 text-[11px] text-subtle">{c.note}</p>}</div>)}</div>
      <Panel title="Activity log" description="Every recorded admin action in the range, newest first (latest 150).">{a.log.length ? rows(a.log) : <Empty title="No admin activity in this range" />}</Panel>
      {showLogins && <Panel title="Admin login history" description="Visible to Super Admins only.">{a.logins.length ? rows(a.logins) : <Empty title="No logins in this range" />}</Panel>}
      <Panel title="Automation executions">{a.jobs.length ? <Table><thead className="bg-mist"><tr><th className={th}>Job</th><th className={`${th} text-right`}>Succeeded</th><th className={`${th} text-right`}>Failed</th><th className={`${th} text-right`}>Other</th></tr></thead><tbody className="divide-y divide-line">{a.jobs.map((j) => <tr key={j.type}><td className={td}>{j.type}</td><td className={`${td} text-right`}>{j.ok}</td><td className={`${td} text-right`}>{j.failed}</td><td className={`${td} text-right`}>{j.other}</td></tr>)}</tbody></Table> : <Empty title="No automation ran in this range" />}</Panel>
    </div>
  );
}

export function Reports({ r }: { r: Range }) {
  return (
    <Panel title="Analytics reports" description={`Exports use the selected range: ${r.from} → ${r.to}. Every download is recorded in the activity log.`}>
      <Table><thead className="bg-mist"><tr><th className={th}>Report</th><th className={th}>Download</th></tr></thead><tbody className="divide-y divide-line">{Object.entries(reportKinds).map(([k, name]) => <tr key={k}><td className={td}>{name}</td><td className={td}><span className="flex gap-3 text-sm"><a className="text-royal hover:underline" href={`/api/admin/analytics/report?kind=${k}&format=pdf&${q(r)}`} data-report={`${k}-pdf`}>PDF</a><a className="text-royal hover:underline" href={`/api/admin/analytics/report?kind=${k}&format=csv&${q(r)}`} data-report={`${k}-csv`}>CSV</a></span></td></tr>)}</tbody></Table>
    </Panel>
  );
}
export { labelCls };
