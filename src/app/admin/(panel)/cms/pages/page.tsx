import Link from "next/link";
import { requirePage } from "@/lib/auth/session";
import { can, type Role } from "@/lib/auth/permissions";
import { listPages, PAGE_STATUSES } from "@/lib/cms/pages";
import { PageTitle, Panel, Badge, Table, th, td, fieldCls } from "@/components/admin/ui";
import { ActionForm, Submit } from "@/components/admin/forms";
import { duplicatePageAction, deletePageAction } from "../actions";

const tone = (s: string) => (s === "PUBLISHED" ? "ok" : s === "SCHEDULED" ? "info" : s === "IN_REVIEW" ? "warn" : "muted") as "ok" | "info" | "warn" | "muted";

export default async function PagesList({ searchParams }: PageProps<"/admin/cms/pages">) {
  const u = await requirePage("cms.view");
  const sp = await searchParams;
  const q = String(sp.q ?? ""), status = String(sp.status ?? ""), page = Math.max(1, Number(sp.page) || 1);
  const { rows, total, take } = await listPages({ q, status, page });
  const pages = Math.max(1, Math.ceil(total / take));
  const edit = can(u.role as Role, "cms.edit"), pub = can(u.role as Role, "cms.publish");
  const href = (p: number) => `/admin/cms/pages?${new URLSearchParams({ ...(q && { q }), ...(status && { status }), page: String(p) })}`;
  return (
    <>
      <PageTitle title="Pages" description="Pages built in the CMS render at their own URL. Existing site pages (home, about, academy…) are unchanged and not listed here.">{edit && <Link href="/admin/cms/pages/new" className="rounded-full bg-royal px-4 py-2 text-sm text-white">New page</Link>}</PageTitle>
      <Panel>
        <form className="mb-3 flex flex-wrap gap-2" role="search">
          <input name="q" defaultValue={q} placeholder="Search title or URL" aria-label="Search pages" className={`${fieldCls} max-w-xs`} />
          <select name="status" defaultValue={status} aria-label="Status" className={`${fieldCls} max-w-[11rem]`}><option value="">All statuses</option>{PAGE_STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
          <button className="h-9 rounded-full border border-line-strong px-4 text-sm">Filter</button>
        </form>
        {rows.length ? <Table><thead><tr><th className={th}>Page</th><th className={th}>Status</th><th className={th}>Visibility</th><th className={th}>Version</th><th className={th}>Updated</th><th className={th}><span className="sr-only">Actions</span></th></tr></thead><tbody>
          {rows.map((p) => <tr key={p.id} className="border-t border-line">
            <td className={td}><Link className="font-medium text-royal hover:underline" href={`/admin/cms/pages/${p.id}`}>{p.title}</Link><div className="text-xs text-muted">/{p.slug}</div></td>
            <td className={td}><Badge tone={tone(p.status)}>{p.status.replace("_", " ")}</Badge>{p.scheduledAt && <div className="text-xs text-muted">{p.scheduledAt.toISOString().slice(0, 16).replace("T", " ")} UTC</div>}</td>
            <td className={td}>{p.visibility}</td>
            <td className={td}>v{p.version}{p.publishedVersion ? <span className="text-xs text-muted"> (live v{p.publishedVersion})</span> : null}</td>
            <td className={td}>{p.updatedAt.toISOString().slice(0, 10)}<div className="text-xs text-muted">{p.updatedBy}</div></td>
            <td className={`${td} whitespace-nowrap`}><div className="flex items-center gap-2">
              {p.status === "PUBLISHED" && <a className="text-xs text-royal underline" href={`/${p.slug}`} target="_blank" rel="noreferrer">View</a>}
              {edit && <form action={duplicatePageAction}><input type="hidden" name="id" value={p.id} /><button className="text-xs text-royal underline">Duplicate</button></form>}
              {pub && !["PUBLISHED", "SCHEDULED"].includes(p.status) && <ActionForm action={deletePageAction} refreshOnSuccess><input type="hidden" name="id" value={p.id} /><Submit variant="danger" className="!h-7 !px-3 !text-xs">Delete</Submit></ActionForm>}
            </div></td></tr>)}
        </tbody></Table> : <p className="py-6 text-sm text-muted">No pages match.</p>}
        <div className="mt-3 flex items-center justify-between text-sm text-muted"><span>{total} page{total === 1 ? "" : "s"}</span><span className="flex gap-3">{page > 1 && <Link className="text-royal" href={href(page - 1)}>← Previous</Link>}<span>Page {page} of {pages}</span>{page < pages && <Link className="text-royal" href={href(page + 1)}>Next →</Link>}</span></div>
      </Panel>
    </>
  );
}
