import { requirePage } from "@/lib/auth/session";
import { db } from "@/lib/prisma";
import { trackedEvents } from "@/lib/analytics";
import { site } from "@/lib/site";
import { can, type Role } from "@/lib/auth/permissions";
import { tagStatus, trackingWarnings, type TagStatus } from "@/lib/seo/tracking";
import { trackingConfigUncached } from "@/lib/tracking-config";
import { ActionForm, Submit } from "@/components/admin/forms";
import { Badge, PageTitle, Panel, Table, fieldCls, labelCls, td, th } from "@/components/admin/ui";
import { checkLiveSite, saveTracking, type TrackingCheck } from "./actions";
import type { TagsSeen } from "@/app/api/tracking/seen/route";

export const metadata = { title: "Tracking diagnostics" };
const tone = (t: TagStatus) => (t === "VERIFIED WORKING" ? "ok" : t === "INSTALLED — NOT VERIFIED" || t === "CONFIGURED" ? "info" : t === "DISABLED" ? "muted" : t === "CONFIGURATION REQUIRED" ? "warn" : "bad");
const stamp = (iso?: string | null) => (iso ? `${iso.slice(0, 16).replace("T", " ")} UTC` : "never");
const when = (d?: Date | null) => (d ? `${d.toISOString().slice(0, 16).replace("T", " ")} UTC` : "never");

async function load() {
  const day = 86_400_000, now = Date.now();
  return Promise.all([
    db().integration.findUnique({ where: { key: "ga4" } }),
    db().ga4Dim.groupBy({ by: ["key"], where: { kind: "event", date: { gte: new Date(now - 28 * day) } }, _sum: { events: true } }),
    db().lead.groupBy({ by: ["status"], where: { createdAt: { gte: new Date(now - 90 * day) } }, _count: true }),
    trackingConfigUncached(),
    db().setting.findMany({ where: { key: { in: ["tracking_check", "tracking_seen"] } } }),
  ]);
}

export default async function TrackingPage() {
  const user = await requirePage("seo.audit");
  const [ga4, evRows, leads, cfg, rows] = await load();
  const ev = new Map(evRows.map((r) => [r.key, r._sum.events ?? 0]));
  const check = rows.find((r) => r.key === "tracking_check")?.value as TrackingCheck | undefined;
  const seen = (rows.find((r) => r.key === "tracking_seen")?.value ?? {}) as TagsSeen;
  const viaContainer = check?.gtm?.destinations ?? [];
  const gtmStatus = tagStatus({ enabled: cfg.enabled, value: cfg.configured.gtm, valid: Boolean(cfg.ids.gtm || (!cfg.enabled && !cfg.invalid.includes("gtm"))), check: check?.gtm ? { ok: check.page.ok && check.gtm.inPage && check.gtm.published, at: check.at } : null, seenAt: seen.gtm?.id === cfg.ids.gtm ? seen.gtm?.at : null });
  // With a container, GA4 is delivered by it: it counts as installed when the published container sends to that ID.
  const ga4Value = cfg.configured.ga4 || (cfg.ids.gtm ? viaContainer[0] ?? "" : "");
  const ga4Valid = Boolean(cfg.ids.ga4) || (!cfg.invalid.includes("ga4") && Boolean(ga4Value));
  const ga4Installed = cfg.ids.gtm ? Boolean(check?.gtm?.published && check.gtm.inPage && viaContainer.includes(ga4Value)) : Boolean(check?.ga4?.inPage && check.page.ok);
  const ga4Status = tagStatus({ enabled: cfg.enabled, value: ga4Value, valid: ga4Valid, check: check && ga4Valid ? { ok: ga4Installed, at: check.at } : null, seenAt: seen.ga4?.ids.includes(ga4Value) ? seen.ga4.at : null });
  const warnings = trackingWarnings(cfg.ids, cfg.configured, site.url, process.env.NODE_ENV);
  if (cfg.ids.gtm && cfg.configured.ga4 && !cfg.invalid.includes("ga4") && check?.gtm?.published && !viaContainer.includes(cfg.configured.ga4)) warnings.push(`The published container ${cfg.ids.gtm} does not send to ${cfg.configured.ga4}; it sends to ${viaContainer.join(", ") || "no GA4 property"}.`);
  const canEdit = can(user.role as Role, "settings.credentials");
  const rowsOut = [
    { name: "Google Tag Manager", id: cfg.configured.gtm, source: cfg.source.gtm, status: gtmStatus, detail: check?.gtm ? `${check.gtm.inPage ? "In the live page" : "Not in the live page"} · container ${check.gtm.published ? "published" : "not reachable"}${check.gtm.error ? ` · ${check.gtm.error}` : ""}` : "Not checked yet", seen: seen.gtm?.id === cfg.ids.gtm ? seen.gtm?.at : null, how: "Tag Assistant (tagassistant.google.com): open the site, accept cookies." },
    { name: cfg.ids.gtm ? "Google Analytics 4 (through GTM)" : "Google Analytics 4 (direct tag)", id: ga4Value, source: cfg.configured.ga4 ? cfg.source.ga4 : ga4Value ? "container" : null, status: ga4Status, detail: cfg.ids.gtm ? (viaContainer.length ? `The container sends to ${viaContainer.join(", ")}` : check ? "The container sends to no GA4 property" : "Not checked yet") : check?.ga4 ? (check.ga4.inPage ? "In the live page" : "Not in the live page") : "Not checked yet", seen: seen.ga4?.ids.includes(ga4Value) ? seen.ga4.at : null, how: "GA4 → Reports → Realtime, or Admin → DebugView." },
  ];
  return (
    <>
      <PageTitle title="Google Tag Manager & Analytics" description="Which tags the website loads, and whether they have been seen working. Tags load only after a visitor accepts analytics cookies. A tag is shown as working only after a real browser reported it loaded." />
      {warnings.length > 0 && <div role="alert" data-tracking-warnings className="mb-4 rounded-[10px] bg-[#fff6e5] p-3 text-sm text-[#8a5a00]"><ul className="list-disc space-y-1 pl-5">{warnings.map((w) => <li key={w}>{w}</li>)}</ul></div>}
      <Panel title="Status" className="mb-4" action={<ActionForm action={checkLiveSite}><Submit variant="secondary" pendingText="Checking…">Check the live site</Submit></ActionForm>}>
        <Table><thead><tr><th className={th}>Integration</th><th className={th}>Configured ID</th><th className={th}>Status</th><th className={th}>Last check</th><th className={th}>Seen working</th></tr></thead>
          <tbody className="divide-y divide-line">{rowsOut.map((r) => (
            <tr key={r.name} data-tag={r.name}>
              <td className={td}>{r.name}<div className="text-xs text-muted">{r.how}</div></td>
              <td className={td}><span className="font-mono text-xs">{r.id || "—"}</span>{r.source && <div className="text-xs text-muted">from {r.source === "admin" ? "this page" : r.source === "container" ? "the GTM container" : "environment variable"}</div>}</td>
              <td className={td}><Badge tone={tone(r.status)}>{r.status}</Badge></td>
              <td className={`${td} text-xs`}>{check ? stamp(check.at) : "never"}<div className="text-muted">{r.detail}</div></td>
              <td className={`${td} text-xs`}>{r.seen ? `In a visitor's browser, ${stamp(r.seen)}` : "Not yet"}</td>
            </tr>))}</tbody></Table>
        {check && !check.page.ok && <p className="mt-2 text-sm text-danger">The live site ({check.page.url}) could not be read: {check.page.error ?? `HTTP ${check.page.status}`}.</p>}
        <p className="mt-3 text-xs text-muted">Only one route delivers GA4: through the GTM container when one is set, otherwise the site&apos;s own GA4 tag. Page views, including navigation inside the site, come from GA4 enhanced measurement. Without JavaScript nothing loads: a no-script fallback could not ask for consent, so the site has none.</p>
      </Panel>
      {canEdit && (
        <Panel title="Settings" className="mb-4" description="Values here take priority over the NEXT_PUBLIC_GTM_ID and NEXT_PUBLIC_GA4_ID environment variables and need no redeploy. Leave a field empty to use the environment variable.">
          <ActionForm action={saveTracking} refreshOnSuccess className="grid gap-3 sm:grid-cols-[1fr_1fr_auto_auto] sm:items-end">
            <div><label className={labelCls} htmlFor="gtmId">GTM container ID</label><input id="gtmId" name="gtmId" defaultValue={cfg.source.gtm === "admin" ? cfg.configured.gtm : ""} placeholder={cfg.source.gtm === "environment" ? `${cfg.configured.gtm} (environment)` : "GTM-XXXXXXX"} className={`${fieldCls} font-mono`} /></div>
            <div><label className={labelCls} htmlFor="ga4Id">GA4 Measurement ID</label><input id="ga4Id" name="ga4Id" defaultValue={cfg.source.ga4 === "admin" ? cfg.configured.ga4 : ""} placeholder={cfg.source.ga4 === "environment" ? `${cfg.configured.ga4} (environment)` : "G-XXXXXXXXXX"} className={`${fieldCls} font-mono`} /></div>
            <label className="flex h-9 items-center gap-2 text-sm"><input type="checkbox" name="enabled" defaultChecked={cfg.enabled} />Tracking enabled</label>
            <Submit>Save</Submit>
          </ActionForm>
          <p className="mt-2 text-xs text-muted">With a GTM container, the GA4 ID is used only to confirm the container sends to the right property; it is not loaded a second time.</p>
        </Panel>
      )}
      <Panel title="Events the website can send" description="Compared with what GA4 reported over the last 28 days (from the last GA4 sync, not live)." className="mb-4">
        <p className="mb-2 text-xs text-muted">GA4 data last synced: {when(ga4?.lastSyncAt)}{ga4?.lastError ? ` · last error: ${ga4.lastError}` : ""}</p>
        <Table><thead><tr><th className={th}>Event</th><th className={th}>Received by GA4 (28 days)</th></tr></thead>
          <tbody className="divide-y divide-line">{trackedEvents.map((e) => (
            <tr key={e} data-event={e}><td className={`${td} font-mono text-xs`}>{e}</td><td className={td}>{!ga4?.lastSyncAt ? <span className="text-muted">Unknown — GA4 has not been synced</span> : ev.has(e) ? <Badge tone="ok">{ev.get(e)} event(s)</Badge> : <Badge tone="warn">None received</Badge>}</td></tr>))}</tbody></Table>
        <p className="mt-3 text-xs text-muted">Not tracked: internship enquiries and course registrations other than the Academy form — the site has no separate action for them. No event carries a name, e-mail address, phone number or message.</p>
      </Panel>
      <Panel title="Enquiry funnel (last 90 days, from this site's own database)" description="Counts of recorded enquiries by stage. These are leads stored by the website, not GA4 sessions.">
        {leads.length ? <ul className="flex flex-wrap gap-2">{leads.map((l) => <li key={l.status}><Badge>{l.status.toLowerCase()}: {l._count}</Badge></li>)}</ul> : <p className="text-sm text-muted" data-empty="funnel">No enquiries recorded in the last 90 days.</p>}
      </Panel>
    </>
  );
}
