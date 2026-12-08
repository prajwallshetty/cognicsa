import { requirePage } from "@/lib/auth/session";
import { db } from "@/lib/prisma";
import { PageTitle, Panel, Table, th, td, Badge } from "@/components/admin/ui";
import Link from "next/link";

export default async function Activity({ searchParams }: PageProps<"/admin/cms/activity">) {
  await requirePage("cms.view");
  const page = Math.max(1, Number((await searchParams).page) || 1), take = 40;
  const where = { action: { startsWith: "cms." } };
  const [rows, total, events] = await Promise.all([
    db().auditLog.findMany({ where, orderBy: { createdAt: "desc" }, take, skip: (page - 1) * take, select: { id: true, userEmail: true, action: true, entity: true, entityId: true, createdAt: true } }),
    db().auditLog.count({ where }),
    db().cmsEvent.findMany({ orderBy: { at: "desc" }, take: 10 }),
  ]);
  const pages = Math.max(1, Math.ceil(total / take));
  return (
    <>
      <PageTitle title="Activity" description="Every CMS change is recorded with who, what and when. Content-change notifications for the SEO Engine are listed below." />
      <Panel title="Audit log">
        {rows.length ? <Table><thead><tr><th className={th}>When (UTC)</th><th className={th}>Who</th><th className={th}>Action</th><th className={th}>Item</th></tr></thead><tbody>{rows.map((r) => <tr key={r.id} className="border-t border-line"><td className={td}>{r.createdAt.toISOString().slice(0, 16).replace("T", " ")}</td><td className={td}>{r.userEmail}</td><td className={td}><Badge>{r.action}</Badge></td><td className={td}>{r.entity} <span className="text-xs text-muted">{r.entityId?.slice(0, 10)}</span></td></tr>)}</tbody></Table> : <p className="py-4 text-sm text-muted">No CMS activity yet.</p>}
        <div className="mt-3 flex items-center justify-between text-sm text-muted"><span>{total} entries</span><span className="flex gap-3">{page > 1 && <Link className="text-royal" href={`/admin/cms/activity?page=${page - 1}`}>← Newer</Link>}<span>Page {page} of {pages}</span>{page < pages && <Link className="text-royal" href={`/admin/cms/activity?page=${page + 1}`}>Older →</Link>}</span></div>
      </Panel>
      <Panel title="Content-change notifications (outbox)" className="mt-4">
        <p className="mb-2 text-xs text-muted">The only link between the CMS and the SEO Engine: content ID, public URL, content type, status and time. The CMS never triggers SEO jobs.</p>
        {events.length ? <ul className="space-y-1 text-sm">{events.map((e) => <li key={e.id}>{e.contentType} <code className="text-xs">{e.url}</code> · {e.status} · {e.at.toISOString().slice(0, 16).replace("T", " ")} · {e.consumedAt ? "consumed" : "pending"}</li>)}</ul> : <p className="text-sm text-muted">None yet.</p>}
      </Panel>
    </>
  );
}
