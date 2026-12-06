import { requirePage } from "@/lib/auth/session";
import { db } from "@/lib/prisma";
import { can, type Role } from "@/lib/auth/permissions";
import { ActionForm, Submit } from "@/components/admin/forms";
import { PageTitle, Panel, Table, fieldCls, td, th } from "@/components/admin/ui";
import { decideLink, generateLinks } from "./actions";

export default async function LinksPage() {
  const user = await requirePage("seo.links");
  const manage = can(user.role as Role, "seo.links");
  const [pending, live] = await Promise.all([
    db().linkSuggestion.findMany({ where: { status: "PENDING" }, orderBy: { createdAt: "desc" }, take: 200 }),
    db().linkSuggestion.findMany({ where: { status: { in: ["APPROVED", "APPLIED"] } }, orderBy: { createdAt: "desc" }, take: 100 }),
  ]);
  return (
    <>
      <PageTitle title="Internal linking" description="Contextual links between courses, workshops and articles. The anchor text must already appear naturally in the source page; approved links are added to the live page automatically.">
        {manage && <ActionForm action={generateLinks}><Submit pendingText="Finding links…">Find new suggestions</Submit></ActionForm>}
      </PageTitle>
      <Panel title={`Pending (${pending.length})`}>
        {pending.length ? <Table><thead><tr><th className={th}>From</th><th className={th}>To</th><th className={th}>Anchor (editable)</th><th className={th}>Why</th><th className={th} /></tr></thead>
          <tbody className="divide-y divide-line">{pending.map((s) => <tr key={s.id}><td className={`${td} break-all`}>{s.fromPath}</td><td className={`${td} break-all`}>{s.toPath}</td>
            <td className={td}>{manage ? <ActionForm action={decideLink} className="flex gap-2"><input type="hidden" name="id" value={s.id} /><input type="hidden" name="decision" value="approve" /><input name="anchor" defaultValue={s.anchor} aria-label="Anchor text" className={fieldCls} /><Submit>Approve</Submit></ActionForm> : s.anchor}</td>
            <td className={`${td} text-muted`}>{s.reason}</td>
            <td className={td}>{manage && <ActionForm action={decideLink}><input type="hidden" name="id" value={s.id} /><input type="hidden" name="decision" value="reject" /><Submit variant="secondary">Reject</Submit></ActionForm>}</td></tr>)}</tbody></Table>
          : <p className="text-sm text-muted">No pending suggestions.</p>}
      </Panel>
      <Panel title={`Live links (${live.length})`} className="mt-4">
        {live.length ? <Table><thead><tr><th className={th}>From</th><th className={th}>To</th><th className={th}>Anchor</th><th className={th} /></tr></thead><tbody className="divide-y divide-line">{live.map((s) => <tr key={s.id}><td className={`${td} break-all`}>{s.fromPath}</td><td className={`${td} break-all`}>{s.toPath}</td><td className={td}>{s.anchor}</td><td className={td}>{manage && <ActionForm action={decideLink}><input type="hidden" name="id" value={s.id} /><input type="hidden" name="decision" value="remove" /><Submit variant="secondary">Remove</Submit></ActionForm>}</td></tr>)}</tbody></Table> : <p className="text-sm text-muted">None yet.</p>}
      </Panel>
    </>
  );
}
