import { db } from "@/lib/prisma";
import { ActionForm, Submit } from "@/components/admin/forms";
import { Table, fieldCls, td, th } from "@/components/admin/ui";
import { approveProposal, rejectProposal } from "./proposal-actions";

export async function ProposalList({ origin, canEdit }: { origin?: string; canEdit: boolean }) {
  const rows = await db().seoProposal.findMany({ where: { status: "PENDING", ...(origin ? { origin } : {}) }, orderBy: { createdAt: "desc" }, take: 100 });
  if (!rows.length) return <p className="text-sm text-muted">No pending proposals.</p>;
  return (
    <Table><thead><tr><th className={th}>Page</th><th className={th}>Field</th><th className={th}>Current</th><th className={th}>Proposed (editable)</th><th className={th} /></tr></thead>
      <tbody className="divide-y divide-line">{rows.map((p) => (
        <tr key={p.id}><td className={`${td} break-all`}>{p.path}</td><td className={td}>{p.field}</td><td className={`${td} max-w-56 text-muted`}>{p.current || "—"}</td>
          <td className={`${td} min-w-72`}>{canEdit ? (
            <ActionForm action={approveProposal} className="space-y-2"><input type="hidden" name="id" value={p.id} />
              <textarea name="proposed" rows={3} defaultValue={p.proposed} aria-label={`Proposed ${p.field} for ${p.path}`} className={`${fieldCls} h-auto py-2`} />
              {p.rationale && <p className="text-xs text-muted">{p.rationale}</p>}<Submit>Approve &amp; apply</Submit></ActionForm>) : p.proposed}</td>
          <td className={td}>{canEdit && <ActionForm action={rejectProposal}><input type="hidden" name="id" value={p.id} /><Submit variant="secondary">Reject</Submit></ActionForm>}</td></tr>))}</tbody></Table>
  );
}
