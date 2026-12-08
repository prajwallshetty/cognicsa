import { requirePage } from "@/lib/auth/session";
import { lastAuditReport, statusLabels, type AuditStatus } from "@/lib/services/system/integration-audit";
import { ActionForm, Submit } from "@/components/admin/forms";
import { Badge, NotConnected, PageTitle, Panel, Table, td, th } from "@/components/admin/ui";
import { runAuditNow } from "./actions";

export const metadata = { title: "Integration audit" };
const tone: Record<AuditStatus, "ok" | "info" | "warn" | "muted" | "bad"> = { verified: "ok", configured: "info", partial: "warn", not_implemented: "muted", failing: "bad", needs_credentials: "warn" };
const when = (iso: string | null) => (iso ? `${iso.slice(0, 16).replace("T", " ")} UTC` : "never");

export default async function IntegrationAuditPage() {
  await requirePage("seo.audit");
  const r = await lastAuditReport();
  const counts = r ? (Object.keys(statusLabels) as AuditStatus[]).map((s) => [s, r.rows.filter((x) => x.status === s).length] as const) : [];
  return (
    <>
      <PageTitle title="Integration audit" description="Every integration, checked with real calls where credentials allow. A variable being set is never treated as proof that something works. Each status states its evidence.">
        <ActionForm action={runAuditNow}><Submit pendingText="Running live checks…">Run live checks</Submit></ActionForm>
      </PageTitle>
      {!r ? <NotConnected what="Integration audit" hint="No audit has run yet. Click “Run live checks”: it calls the database, Google, the website files and every connected provider." /> : (
        <>
          <p className="mb-3 text-sm text-muted" data-audit-at>Checked {when(r.at)}. Results are from that moment; run the checks again for a fresh view.</p>
          <div className="mb-4 flex flex-wrap gap-2">{counts.map(([s, n]) => <Badge key={s} tone={tone[s]}>{n} {statusLabels[s].toLowerCase()}</Badge>)}</div>
          <Panel>
            <Table className="[&_table]:min-w-[60rem]"><thead className="bg-mist"><tr><th className={th}>Integration</th><th className={th}>Status</th><th className={th}>Evidence</th><th className={th}>Last success</th><th className={th}>Last error</th><th className={th}>Missing</th><th className={th}>Corrective action</th></tr></thead>
              <tbody className="divide-y divide-line">{r.rows.map((x) => (
                <tr key={x.key} data-integration={x.key} data-status={x.status}>
                  <td className={`${td} font-medium`}>{x.name}</td>
                  <td className={td}><Badge tone={tone[x.status]}>{statusLabels[x.status]}</Badge></td>
                  <td className={`${td} text-xs`}>{x.api}</td>
                  <td className={`${td} text-xs`}>{when(x.lastSuccess)}</td>
                  <td className={`${td} text-xs text-danger`}>{x.lastError ?? "—"}</td>
                  <td className={`${td} text-xs`}>{x.missing.length ? x.missing.join("; ") : "—"}</td>
                  <td className={`${td} text-xs text-muted`}>{x.action}</td>
                </tr>))}</tbody></Table>
          </Panel>
        </>
      )}
    </>
  );
}
