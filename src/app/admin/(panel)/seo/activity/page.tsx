import { requirePage } from "@/lib/auth/session";
import { db } from "@/lib/prisma";
import { ActionForm, Submit } from "@/components/admin/forms";
import { Badge, PageTitle, Panel, Table, td, th } from "@/components/admin/ui";
import { markRead } from "./actions";

export default async function ActivityPage() {
  await requirePage("seo.view");
  const [notes, logs] = await Promise.all([db().notification.findMany({ orderBy: { createdAt: "desc" }, take: 30 }), db().auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 100 })]);
  const t = (d: Date) => d.toISOString().slice(0, 16).replace("T", " ");
  return (
    <>
      <PageTitle title="Activity" description="Notifications and an audit trail of every change made in the admin panel." />
      <Panel title="Notifications" action={<ActionForm action={markRead}><Submit variant="secondary">Mark all read</Submit></ActionForm>}>
        {notes.length ? <ul className="space-y-2 text-sm">{notes.map((n) => <li key={n.id} className={n.read ? "text-muted" : ""}><Badge tone={n.level === "error" ? "bad" : n.level === "warning" ? "warn" : "info"}>{n.level}</Badge> <strong>{n.title}</strong> <span className="text-xs text-muted">{t(n.createdAt)} UTC</span>{n.body && <p className="whitespace-pre-line text-xs text-muted">{n.body}</p>}</li>)}</ul> : <p className="text-sm text-muted">Nothing yet.</p>}
      </Panel>
      <Panel title="Audit log" className="mt-4">
        <Table><thead><tr><th className={th}>When (UTC)</th><th className={th}>User</th><th className={th}>Action</th><th className={th}>Entity</th></tr></thead>
          <tbody className="divide-y divide-line">{logs.map((l) => <tr key={l.id}><td className={td}>{t(l.createdAt)}</td><td className={td}>{l.userEmail ?? "system"}</td><td className={td}>{l.action}</td><td className={`${td} text-xs text-muted`}>{l.entity ? `${l.entity} ${l.entityId ?? ""}` : ""}</td></tr>)}</tbody></Table>
      </Panel>
    </>
  );
}
