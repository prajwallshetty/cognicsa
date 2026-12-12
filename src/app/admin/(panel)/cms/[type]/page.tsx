import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePage } from "@/lib/auth/session";
import { can, type Role } from "@/lib/auth/permissions";
import { entryDef } from "@/lib/cms/entry-types";
import { listEntries } from "@/lib/cms/entries";
import { XR_ENTRY_TYPE, XR_PATH, XR_SLUG } from "@/lib/content/xr-programme";
import { createXrEntryAction } from "../actions";
import { PageTitle, Panel, Badge, Table, th, td, fieldCls } from "@/components/admin/ui";

export function generateStaticParams() { return [{ type: "service" }]; }

export default async function EntryList({ params, searchParams }: PageProps<"/admin/cms/[type]">) {
  const u = await requirePage("cms.view");
  const { type } = await params;
  const def = entryDef(type);
  if (!def) notFound();
  const sp = await searchParams;
  const q = String(sp.q ?? ""), status = String(sp.status ?? ""), page = Math.max(1, Number(sp.page) || 1);
  const { rows, total, take } = await listEntries(type, { q, status, page });
  const pages = Math.max(1, Math.ceil(total / take));
  const href = (p: number) => `/admin/cms/${type}?${new URLSearchParams({ ...(q && { q }), ...(status && { status }), page: String(p) })}`;
  return (
    <>
      <PageTitle title={def!.plural} description={def!.description}>{can(u.role as Role, "cms.edit") && <Link href={`/admin/cms/${type}/new`} className="rounded-full bg-royal px-4 py-2 text-sm text-white">New {def!.label.toLowerCase()}</Link>}</PageTitle>
      {type === XR_ENTRY_TYPE && !rows.some((r) => r.slug === XR_SLUG) && !q && !status && (
        <Panel>
          <div data-xr-start className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <p className="max-w-2xl text-muted">The AR / VR / XR &amp; Spatial Computing page (<Link className="text-royal" href={XR_PATH}>{XR_PATH}</Link>) currently shows its built-in text. Create an editable copy to change it here; it stays a draft until you publish it.</p>
            {can(u.role as Role, "cms.edit") && <form action={createXrEntryAction}><button className="rounded-full bg-royal px-4 py-2 text-sm text-white">Edit the AR / VR / XR page</button></form>}
          </div>
        </Panel>
      )}
      <Panel>
        <form className="mb-3 flex flex-wrap gap-2" role="search"><input name="q" defaultValue={q} placeholder="Search" aria-label="Search" className={`${fieldCls} max-w-xs`} /><select name="status" defaultValue={status} aria-label="Status" className={`${fieldCls} max-w-[10rem]`}><option value="">All</option><option value="DRAFT">Draft</option><option value="PUBLISHED">Published</option><option value="ARCHIVED">Archived</option></select><button className="h-9 rounded-full border border-line-strong px-4 text-sm">Filter</button></form>
        {rows.length ? <Table><thead><tr><th className={th}>{def!.titleLabel}</th><th className={th}>Status</th><th className={th}>Order</th><th className={th}>Updated</th></tr></thead><tbody>{rows.map((r) => <tr key={r.id} className="border-t border-line"><td className={td}><Link className="font-medium text-royal hover:underline" href={`/admin/cms/${type}/${r.id}`}>{r.title}</Link></td><td className={td}><Badge tone={r.status === "PUBLISHED" ? "ok" : "muted"}>{r.status}</Badge></td><td className={td}>{r.sortOrder}</td><td className={td}>{r.updatedAt.toISOString().slice(0, 10)}</td></tr>)}</tbody></Table> : <p className="py-6 text-sm text-muted">Nothing here yet.</p>}
        <div className="mt-3 flex items-center justify-between text-sm text-muted"><span>{total} item{total === 1 ? "" : "s"}</span><span className="flex gap-3">{page > 1 && <Link className="text-royal" href={href(page - 1)}>← Previous</Link>}<span>Page {page} of {pages}</span>{page < pages && <Link className="text-royal" href={href(page + 1)}>Next →</Link>}</span></div>
      </Panel>
    </>
  );
}
