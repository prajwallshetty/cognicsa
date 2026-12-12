import { requirePage } from "@/lib/auth/session";
import { can, type Role } from "@/lib/auth/permissions";
import { credentialStatus } from "@/lib/credentials";
import { googleClient, redirectUri } from "@/lib/integrations/google/google";
import { integrationCards } from "@/lib/services/system/status";
import { envReport } from "@/lib/services/system/env";
import { AiConfig } from "@/components/admin/ai-config";
import { IntegrationsConfig } from "@/components/admin/integrations-config";
import { DbCard, StatusGrid } from "@/components/admin/health";
import { ActionForm, Submit } from "@/components/admin/forms";
import { Badge, PageTitle, Panel, fieldCls, labelCls } from "@/components/admin/ui";
import { removeGoogleClient, retestAll, saveGoogleClient, testDatabaseUrl } from "../actions";

export const metadata = { title: "Integrations" };

export default async function IntegrationsPage({ searchParams }: PageProps<"/admin/settings/integrations">) {
  const user = await requirePage("seo.view");
  const role = user.role as Role;
  const admin = can(role, "settings.credentials");
  const sp = await searchParams;
  const [{ cards, health }, creds, client, env] = await Promise.all([integrationCards(), credentialStatus(), googleClient(), envReport()]);
  const gc = creds.find((c) => c.provider === "google_client");
  const set = (n: string) => env.rows.find((r) => r.name === n)?.set ?? false;
  const dfs = creds.find((c) => c.provider === "dataforseo");
  return (
    <>
      <PageTitle title="Integrations" description="Connect and monitor the database, AI providers, Google services and research tools. Statuses are real checks, not labels. Secrets are encrypted and never sent to the browser.">
        {admin && <ActionForm action={retestAll}><Submit variant="secondary" pendingText="Testing…">Re-test all connections</Submit></ActionForm>}
      </PageTitle>
      <StatusGrid cards={cards} />

      <h2 id="database" className="mt-8 mb-3 font-display text-lg font-semibold">A. Database</h2>
      <Panel><DbCard h={health} detailed={admin} />
        {admin && (
          <div className="mt-5 border-t border-line pt-4">
            <h3 className="text-sm font-semibold">Changing the database</h3>
            <p className="mt-1 max-w-3xl text-sm text-muted">The connection string is read from the <code>DATABASE_URL</code> environment variable when the server starts, so it cannot be changed by saving a value in the app (the app would need the database to find the database). Paste a new URL below to <strong>test</strong> it from the server — it is used for this one request and is never stored, logged or shown again. To switch, set <code>DATABASE_URL</code> in your hosting provider&apos;s environment, restart, then run <code>npm run db:migrate</code>, which only applies new migrations and never resets data.</p>
            <ActionForm action={testDatabaseUrl} className="mt-3 flex flex-wrap items-end gap-3">
              <div className="min-w-72 flex-1"><label className={labelCls} htmlFor="dburl">New PostgreSQL URL (test only)</label><input id="dburl" name="url" type="password" autoComplete="off" placeholder="postgresql://user:password@host:5432/db" className={fieldCls} /></div>
              <Submit variant="secondary" pendingText="Connecting…">Test connection</Submit>
            </ActionForm>
          </div>
        )}
      </Panel>

      {admin && (<>
        <h2 id="providers" className="mt-8 mb-3 scroll-mt-20 font-display text-lg font-semibold">B. LLM providers, keyword and research APIs</h2>
        <p className="mb-3 max-w-3xl text-sm text-muted">Task routing below: <em>Keyword research &amp; SEO analysis</em>, <em>Content generation</em> and <em>Content review</em>. Keyword volume and difficulty appear only when a keyword provider is connected{dfs?.connected ? " and returns them" : " (none is connected, so none are shown)"}; Search Console query data is always available once connected.</p>
        <AiConfig />
      </>)}

      <h2 id="google" className="mt-8 mb-3 font-display text-lg font-semibold">C. Google — Search Console and Analytics</h2>
      {admin && (
        <Panel title="OAuth client" description="From Google Cloud Console → Credentials → OAuth client ID (Web application)." className="mb-4" action={client ? <Badge tone="ok">Configured via {client.source}</Badge> : <Badge>Not configured</Badge>}>
          <p className="mb-3 text-sm text-muted">Authorised redirect URI to register: <code className="break-all">{redirectUri()}</code></p>
          {client?.source === "environment" ? <p className="text-sm text-muted">The client is set by <code>GOOGLE_CLIENT_ID</code> / <code>GOOGLE_CLIENT_SECRET</code>, which take priority over anything saved here.</p> : (
            <div className="flex flex-wrap items-end gap-4">
              <ActionForm action={saveGoogleClient} className="grid flex-1 gap-3 sm:grid-cols-2">
                <div><label className={labelCls} htmlFor="cid">Client ID</label><input id="cid" name="clientId" autoComplete="off" placeholder={gc?.connected ? String(gc.meta.clientId ?? "") : "…apps.googleusercontent.com"} className={fieldCls} /></div>
                <div><label className={labelCls} htmlFor="csec">Client secret</label><input id="csec" name="clientSecret" type="password" autoComplete="off" placeholder={gc?.connected ? `Saved …${gc.last4} — enter to replace` : "Paste secret"} className={fieldCls} /></div>
                <div className="sm:col-span-2"><Submit>Save client</Submit></div>
              </ActionForm>
              {gc?.connected && <ActionForm action={removeGoogleClient}><Submit variant="danger">Remove</Submit></ActionForm>}
            </div>
          )}
        </Panel>
      )}
      <IntegrationsConfig role={role} sp={sp} />

      <h2 id="services" className="mt-8 mb-3 scroll-mt-20 font-display text-lg font-semibold">D. Other services</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {[
          ["Media storage", process.env.VERCEL && !Boolean(process.env.CMS_MEDIA_DIR) ? "Not persistent" : Boolean(process.env.CMS_MEDIA_DIR) ? "Configured" : "Local disk", process.env.VERCEL && !Boolean(process.env.CMS_MEDIA_DIR) ? "CMS uploads are written to the server's disk. On Vercel that disk is temporary, so uploads can fail or disappear. An object-storage driver (for example Vercel Blob) is needed before relying on media uploads in production." : "CMS uploads are stored in CMS_MEDIA_DIR (default ./.cms-media). Use a persistent volume in production."],
          ["Email notifications", set("RESEND_API_KEY") && set("NOTIFY_EMAIL_TO") ? "Configured (Resend)" : set("NOTIFY_WEBHOOK_URL") ? "Webhook configured" : "Not configured", "Failure alerts and enquiry e-mails. Set RESEND_API_KEY + NOTIFY_EMAIL_TO, or NOTIFY_WEBHOOK_URL, in the environment."],
          ["WhatsApp", set("NEXT_PUBLIC_WHATSAPP_NUMBER") ? "Number configured" : "Not configured", "The enquiry button uses NEXT_PUBLIC_WHATSAPP_NUMBER (build-time). Clicks are measured in GA4; there is no WhatsApp API integration."],
          ["Enquiry delivery", set("ENQUIRY_WEBHOOK_URL") || (set("RESEND_API_KEY") && set("ENQUIRY_TO_EMAIL")) ? "Configured" : "Not configured", "Webhook or e-mail used for enquiry forms."],
          ["Image generation", "Not supported", "This application has no image-generation integration, so none can be configured."],
          ["Error monitoring", "Not supported", "No external error-monitoring integration exists. Job failures create in-app notifications (and e-mail/webhook alerts when configured); server errors are in your host's logs."],
        ].map(([t, s, d]) => <Panel key={t} title={t} action={<Badge tone={/^(Configured|Number|Webhook)/.test(s) ? "ok" : s === "Not persistent" ? "warn" : "muted"}>{s}</Badge>}><p className="text-sm text-muted">{d}</p></Panel>)}
      </div>
    </>
  );
}
