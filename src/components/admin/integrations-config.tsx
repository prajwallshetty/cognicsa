import Link from "next/link";
import { db } from "@/lib/prisma";
import { can, type Role } from "@/lib/auth/permissions";
import { credentialStatus } from "@/lib/credentials";
import { googleConfigured, googleMeta, listProperties, redirectUri, SCOPES } from "@/lib/integrations/google/google";
import { ActionForm, Submit } from "@/components/admin/forms";
import { Badge, Panel, fieldCls, labelCls } from "@/components/admin/ui";
import { disconnectGoogle, selectProperties, syncNow } from "@/app/admin/(panel)/seo/integrations/actions";

export async function IntegrationsConfig({ role, sp }: { role: Role; sp: Record<string, string | string[] | undefined> }) {
  const [creds, meta, ints] = await Promise.all([credentialStatus(), googleMeta(), db().integration.findMany()]);
  const google = creds.find((c) => c.provider === "google")!;
  let props: Awaited<ReturnType<typeof listProperties>> | null = null, propsError: string | null = null;
  if (google.connected && can(role, "settings.credentials")) { try { props = await listProperties(); } catch (e) { propsError = e instanceof Error ? e.message : String(e); } }
  const gsc = ints.find((i) => i.key === "gsc"), ga4 = ints.find((i) => i.key === "ga4");
  const when = (d?: Date | null) => (d ? `${d.toISOString().slice(0, 16).replace("T", " ")} UTC` : "never");
  return (
    <>
            {sp.connected && <p className="mb-4 rounded-[10px] bg-[#e7f6ee] p-3 text-sm text-success">Google account connected. Choose your properties below.</p>}
      {typeof sp.error === "string" && <p role="alert" className="mb-4 rounded-[10px] bg-[#fdecec] p-3 text-sm text-danger">Google connection failed: {sp.error}</p>}

      <Panel title="Google — Search Console and GA4" action={google.connected ? (google.lastTestOk === false ? <Badge tone="bad">Error</Badge> : <Badge tone="ok">Connected</Badge>) : <Badge>Not connected</Badge>}>
        {!(await googleConfigured()) ? (
          <div className="space-y-2 text-sm text-muted">
            <p><strong className="text-navy-900">Google OAuth is not configured on the server.</strong> Create an OAuth client (type: Web application) in Google Cloud Console, enable the Search Console API, Google Analytics Data API and Analytics Admin API, then set <code>GOOGLE_CLIENT_ID</code> and <code>GOOGLE_CLIENT_SECRET</code>.</p>
            <p>Authorised redirect URI to register: <code className="break-all">{redirectUri()}</code></p>
          </div>
        ) : (
          <div className="space-y-4 text-sm">
            <dl className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
              <div><dt className="text-xs text-muted">Account</dt><dd>{meta.email ?? (google.connected ? "connected" : "—")}</dd></div>
              <div><dt className="text-xs text-muted">Permissions (read-only)</dt><dd className="break-all text-xs">{google.connected ? SCOPES.map((s) => s.split("/").pop()).join(", ") : "—"}</dd></div>
              <div><dt className="text-xs text-muted">Search Console: last sync</dt><dd>{when(gsc?.lastSyncAt)}{gsc?.lastError && <span className="block text-danger">{gsc.lastError}</span>}</dd></div>
              <div><dt className="text-xs text-muted">GA4: last sync</dt><dd>{when(ga4?.lastSyncAt)}{ga4?.lastError && <span className="block text-danger">{ga4.lastError}</span>}</dd></div>
            </dl>
            {google.lastError && <p className="text-danger">Last check failed: {google.lastError}</p>}
            {can(role, "settings.credentials") && (
              <div className="flex flex-wrap gap-3">
                {/* An API route that redirects to Google's consent screen: a full page load, not a client navigation. */}
                {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
                <a href={`/api/google/connect`} className="inline-flex h-9 items-center rounded-full bg-navy-900 px-4 text-sm font-medium text-white hover:bg-cobalt">{google.connected ? "Reconnect Google" : "Connect Google account"}</a>
                {google.connected && <ActionForm action={disconnectGoogle}><Submit variant="danger">Disconnect</Submit></ActionForm>}
              </div>
            )}
            {props && (
              <ActionForm action={selectProperties} className="grid gap-3 sm:grid-cols-2">
                <div><label className={labelCls} htmlFor="gsc">Search Console property</label>
                  <select id="gsc" name="gsc" defaultValue={meta.gscSite ?? ""} className={fieldCls}><option value="">None</option>{props.sites.map((s) => <option key={s.siteUrl} value={s.siteUrl}>{s.siteUrl} ({s.permissionLevel})</option>)}</select>
                  {props.sitesError && <p className="mt-1 text-xs text-danger">{props.sitesError}</p>}</div>
                <div><label className={labelCls} htmlFor="ga4">GA4 property</label>
                  <select id="ga4" name="ga4" defaultValue={meta.ga4Property ?? ""} className={fieldCls}><option value="">None</option>{props.properties.map((p) => <option key={p.property} value={p.property}>{p.displayName} ({p.property})</option>)}</select>
                  {props.propertiesError && <p className="mt-1 text-xs text-danger">{props.propertiesError}</p>}</div>
                <div className="sm:col-span-2"><Submit>Save properties</Submit></div>
              </ActionForm>
            )}
            {propsError && <p className="text-danger">Could not list properties: {propsError}</p>}
            {google.connected && can(role, "seo.keywords") && (
              <div className="flex flex-wrap gap-3">
                {[["gsc_sync", "Sync Search Console now"], ["ga4_sync", "Sync GA4 now"]].map(([w, l]) => <ActionForm key={w} action={syncNow}><input type="hidden" name="which" value={w} /><Submit variant="secondary" pendingText="Syncing…">{l}</Submit></ActionForm>)}
              </div>
            )}
          </div>
        )}
      </Panel>

      <Panel title="Other services" className="mt-4">
        <ul className="divide-y divide-line text-sm">
          {creds.filter((c) => c.provider !== "google" && c.provider !== "google_client").map((c) => (
            <li key={c.provider} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <span>{c.label}{c.lastError && <span className="block text-xs text-danger">{c.lastError}</span>}</span>
              <span className="flex items-center gap-3 text-xs text-muted">{c.lastTestAt ? `tested ${when(c.lastTestAt)}` : ""}{!c.connected ? <Badge>Not connected</Badge> : c.lastTestOk === false ? <Badge tone="bad">Error</Badge> : <Badge tone="ok">Connected</Badge>}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-muted">Add or replace keys under <Link className="text-royal hover:underline" href="/admin/settings/integrations#providers">Provider keys</Link>.</p>
        {can(role, "seo.keywords") && <ActionForm action={syncNow} className="mt-3"><input type="hidden" name="which" value="integration_health" /><Submit variant="secondary" pendingText="Checking…">Re-test all connections</Submit></ActionForm>}
      </Panel>
    </>
  );
}
