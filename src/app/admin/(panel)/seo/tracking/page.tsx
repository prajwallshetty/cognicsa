import { requirePage } from "@/lib/auth/session";
import { db } from "@/lib/prisma";
import { analyticsIds, trackedEvents } from "@/lib/analytics";
import { site } from "@/lib/site";
import { trackingWarnings } from "@/lib/seo/tracking";
import { Badge, NotConnected, PageTitle, Panel, Table, td, th } from "@/components/admin/ui";

export const metadata = { title: "Tracking diagnostics" };
const raw = (n: string) => process.env[n]?.trim() || "";
const when = (d?: Date | null) => (d ? `${d.toISOString().slice(0, 16).replace("T", " ")} UTC` : "never");

async function load() {
  const day = 86_400_000, now = Date.now();
  return Promise.all([
    db().integration.findUnique({ where: { key: "ga4" } }),
    db().ga4Dim.groupBy({ by: ["key"], where: { kind: "event", date: { gte: new Date(now - 28 * day) } }, _sum: { events: true } }),
    db().lead.groupBy({ by: ["status"], where: { createdAt: { gte: new Date(now - 90 * day) } }, _count: true }),
  ]);
}

export default async function TrackingPage() {
  await requirePage("seo.audit");
  const [ga4, evRows, leads] = await load();
  const ev = new Map(evRows.map((r) => [r.key, r._sum.events ?? 0]));
  const tags = [
    { name: "Google Tag Manager", env: "NEXT_PUBLIC_GTM_ID", value: raw("NEXT_PUBLIC_GTM_ID"), ok: analyticsIds.gtm },
    { name: "GA4 (direct tag)", env: "NEXT_PUBLIC_GA4_ID", value: raw("NEXT_PUBLIC_GA4_ID"), ok: analyticsIds.ga4 },
    { name: "Meta Pixel", env: "NEXT_PUBLIC_META_PIXEL_ID", value: raw("NEXT_PUBLIC_META_PIXEL_ID"), ok: analyticsIds.metaPixel },
  ];
  const warnings = trackingWarnings(analyticsIds, { gtm: raw("NEXT_PUBLIC_GTM_ID"), ga4: raw("NEXT_PUBLIC_GA4_ID"), metaPixel: raw("NEXT_PUBLIC_META_PIXEL_ID") }, site.url, process.env.NODE_ENV);
  const any = tags.some((t) => t.ok);
  return (
    <>
      <PageTitle title="Tracking diagnostics" description="What the website is set up to send, and what GA4 has actually received. Tags load only after a visitor accepts analytics cookies, and the server cannot see inside a visitor's browser, so a tag is never shown as “working” without data from GA4 behind it." />
      {warnings.length > 0 && <div role="alert" data-tracking-warnings className="mb-4 rounded-[10px] bg-[#fff6e5] p-3 text-sm text-[#8a5a00]"><ul className="list-disc space-y-1 pl-5">{warnings.map((w) => <li key={w}>{w}</li>)}</ul></div>}
      <Panel title="Configured tags" className="mb-4">
        {!any && <NotConnected what="Tracking tags" hint="No NEXT_PUBLIC_GTM_ID, NEXT_PUBLIC_GA4_ID or NEXT_PUBLIC_META_PIXEL_ID is set (they are build-time variables: rebuild after setting them). The site sends nothing." />}
        <Table><thead><tr><th className={th}>Tag</th><th className={th}>Variable</th><th className={th}>Status</th><th className={th}>How to verify</th></tr></thead>
          <tbody className="divide-y divide-line">{tags.map((t) => (
            <tr key={t.env} data-tag={t.env}>
              <td className={td}>{t.name}</td><td className={`${td} font-mono text-xs`}>{t.env}</td>
              <td className={td}>{t.ok ? <><Badge tone="info">Configured</Badge> <span className="font-mono text-xs">{t.ok}</span></> : t.value ? <Badge tone="bad">Invalid format</Badge> : <Badge>Not set</Badge>}</td>
              <td className={`${td} text-xs text-muted`}>{t.env === "NEXT_PUBLIC_GTM_ID" ? "GTM Preview mode (tagassistant.google.com)." : t.env === "NEXT_PUBLIC_GA4_ID" ? (analyticsIds.gtm ? "Not loaded while GTM is set." : "GA4 → Admin → DebugView; accept the cookie banner first.") : "Meta Pixel Helper extension, or Events Manager → Test events."}</td>
            </tr>))}</tbody></Table>
        <p className="mt-3 text-xs text-muted">Consent: no tag loads and no event is sent until the visitor accepts analytics. Events carry no names, e-mail addresses or phone numbers.</p>
      </Panel>
      <Panel title="Events the website can send" description="Compared with what GA4 reported over the last 28 days (from the last GA4 sync, not live)." className="mb-4">
        <p className="mb-2 text-xs text-muted">GA4 data last synced: {when(ga4?.lastSyncAt)}{ga4?.lastError ? ` · last error: ${ga4.lastError}` : ""}</p>
        <Table><thead><tr><th className={th}>Event</th><th className={th}>Received by GA4 (28 days)</th></tr></thead>
          <tbody className="divide-y divide-line">{trackedEvents.map((e) => (
            <tr key={e} data-event={e}><td className={`${td} font-mono text-xs`}>{e}</td><td className={td}>{!ga4?.lastSyncAt ? <span className="text-muted">Unknown — GA4 has not been synced</span> : ev.has(e) ? <Badge tone="ok">{ev.get(e)} event(s)</Badge> : <Badge tone="warn">None received</Badge>}</td></tr>))}</tbody></Table>
        <p className="mt-3 text-xs text-muted">Not tracked by the website today: consultation requests, application submissions and other CTA clicks — the site has no such separate actions. Add events when those actions exist.</p>
      </Panel>
      <Panel title="Enquiry funnel (last 90 days, from this site's own database)" description="Counts of recorded enquiries by stage. These are leads stored by the website, not GA4 sessions.">
        {leads.length ? <ul className="flex flex-wrap gap-2">{leads.map((l) => <li key={l.status}><Badge>{l.status.toLowerCase()}: {l._count}</Badge></li>)}</ul> : <p className="text-sm text-muted" data-empty="funnel">No enquiries recorded in the last 90 days.</p>}
      </Panel>
    </>
  );
}
