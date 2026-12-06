import { requirePage } from "@/lib/auth/session";
import { envReport, notUsed } from "@/lib/services/system/env";
import { dbHealth } from "@/lib/services/system/health";
import { DbCard } from "@/components/admin/health";
import { ActionForm, Submit } from "@/components/admin/forms";
import { Badge, PageTitle, Panel, Table, td, th } from "@/components/admin/ui";
import { validateEnvironment } from "../actions";
import { ServerLimits } from "@/components/admin/server-limits";

export const metadata = { title: "Environment" };
const when = (iso?: string | null) => (iso ? `${iso.slice(0, 16).replace("T", " ")} UTC` : "never");

export default async function EnvironmentPage() {
  await requirePage("settings.credentials");
  const [r, h] = await Promise.all([envReport(), dbHealth()]);
  const groups = [...new Set(r.rows.map((x) => x.group))];
  return (
    <>
      <PageTitle title="Environment" description="What the application reads from its environment, whether it is set and whether it looks valid. Values are never displayed (non-secret settings show their value).">
        <ActionForm action={validateEnvironment}><Submit pendingText="Validating…">Run validation</Submit></ActionForm>
      </PageTitle>
      {r.ready.requiredMissing.length ? <p role="alert" data-env-missing className="mb-4 rounded-[10px] bg-[#fdecec] p-3 text-sm text-danger"><strong>Required and missing:</strong> {r.ready.requiredMissing.join(", ")}</p> : <p className="mb-4 rounded-[10px] bg-[#e7f6ee] p-3 text-sm text-success">All required variables are set.</p>}
      <p className="mb-4 rounded-[10px] bg-royal-soft p-3 text-xs text-royal">Environment variables belong to your hosting environment (or <code>.env</code>). The admin panel cannot change them: saving a value in the database would not update the running process. Variables marked <em>build</em> are read at build time, so rebuild after changing them. API keys are different: they are entered under Settings → Integrations and stored encrypted.</p>

      <ServerLimits topics={["scheduler", "jobs", "mode", "ai", "drafts"]} />
      <Panel title="Database" className="mb-4"><DbCard h={h} detailed /></Panel>

      {groups.map((g) => (
        <Panel key={g} title={g} className="mb-4">
          <Table className="[&_table]:min-w-[44rem]"><thead className="bg-mist"><tr><th className={th}>Variable</th><th className={th}>Need</th><th className={th}>Status</th><th className={th}>Where</th><th className={th}>Last validation</th><th className={th}>Purpose / how to set</th></tr></thead>
            <tbody className="divide-y divide-line">{r.rows.filter((x) => x.group === g).map((x) => (
              <tr key={x.name} data-env={x.name} data-set={x.set}>
                <td className={`${td} font-mono text-xs`}>{x.name}{x.build && <span className="ml-1 text-[10px] text-subtle">build</span>}</td>
                <td className={td}>{x.need}</td>
                <td className={td}>{x.set ? <Badge tone="ok">Configured</Badge> : x.need === "required" ? <Badge tone="bad">Missing</Badge> : <Badge>Not set</Badge>}{x.display && <span className="mt-1 block text-xs break-all text-muted">{x.display}</span>}</td>
                <td className={td}>{x.where}</td>
                <td className={td}>{x.lastCheck ? <><Badge tone={x.lastCheck.ok ? "ok" : "bad"}>{x.lastCheck.ok ? "Valid" : "Invalid"}</Badge><span className="mt-1 block text-xs text-muted">{x.lastCheck.detail} · {when(x.lastCheck.at)}</span></> : <span className="text-xs text-muted">Not validated yet</span>}</td>
                <td className={`${td} text-xs text-muted`}>{x.purpose}<br /><span className="text-subtle">{x.how}</span></td>
              </tr>))}</tbody></Table>
        </Panel>
      ))}

      <Panel title="API keys and OAuth (managed in the app, stored encrypted)" className="mb-4">
        <Table><thead className="bg-mist"><tr><th className={th}>Service</th><th className={th}>Status</th><th className={th}>Where</th><th className={th}>Last test</th></tr></thead>
          <tbody className="divide-y divide-line">{r.managed.map((m) => <tr key={m.provider} data-managed={m.provider} data-set={m.configured}><td className={td}>{m.label}</td><td className={td}>{m.configured ? <Badge tone="ok">Saved …{m.last4}</Badge> : <Badge>Not set</Badge>}</td><td className={td}>Settings → Integrations (encrypted in PostgreSQL)</td><td className={td}>{m.configured ? (m.ok === null ? "Not tested" : m.ok ? <Badge tone="ok">Passed {when(m.at)}</Badge> : <Badge tone="bad">Failed</Badge>) : "—"}{m.error && <span className="block text-xs text-danger">{m.error}</span>}</td></tr>)}</tbody></Table>
        <p className="mt-3 text-xs text-muted">Google OAuth client source: {r.googleClientSource === "environment" ? "environment variables" : r.googleClientSource === "settings" ? "saved in Settings → Integrations" : "not configured"}.</p>
      </Panel>

      <Panel title="Names you might expect, and what this application uses instead">
        <ul className="divide-y divide-line text-sm">{notUsed.map((n) => <li key={n.name} className="flex flex-wrap gap-x-4 py-2"><code className="text-xs">{n.name}</code><span className="text-muted">{n.why}</span></li>)}</ul>
      </Panel>
    </>
  );
}
