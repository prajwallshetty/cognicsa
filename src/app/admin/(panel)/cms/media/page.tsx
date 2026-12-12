import Link from "next/link";
import { requirePage } from "@/lib/auth/session";
import { can, type Role } from "@/lib/auth/permissions";
import { db } from "@/lib/prisma";
import { mediaUrl, mediaUsage } from "@/lib/cms/media";
import { PageTitle, Panel, Badge, fieldCls, labelCls } from "@/components/admin/ui";
import { ActionForm, Submit } from "@/components/admin/forms";
import { Uploader } from "./uploader";
import { updateMediaAction, deleteMediaAction, replaceMediaAction } from "../actions";

const kb = (n: number) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export default async function MediaPage({ searchParams }: PageProps<"/admin/cms/media">) {
  const u = await requirePage("cms.view");
  const sp = await searchParams;
  const q = String(sp.q ?? "").slice(0, 80), kind = String(sp.kind ?? ""), folder = String(sp.folder ?? ""), open = String(sp.open ?? ""), page = Math.max(1, Number(sp.page) || 1), take = 24;
  const where = { ...(["image", "video", "document"].includes(kind) ? { kind } : {}), ...(folder ? { folder } : {}), ...(q ? { OR: [{ filename: { contains: q, mode: "insensitive" as const } }, { alt: { contains: q, mode: "insensitive" as const } }] } : {}) };
  const [rows, total, folders, sel] = await Promise.all([
    db().cmsMedia.findMany({ where, orderBy: { createdAt: "desc" }, take, skip: (page - 1) * take, select: { id: true, filename: true, storageKey: true, kind: true, alt: true, size: true } }),
    db().cmsMedia.count({ where }),
    db().cmsMedia.groupBy({ by: ["folder"], _count: true, orderBy: { folder: "asc" }, take: 50 }),
    open ? db().cmsMedia.findUnique({ where: { id: open } }) : null,
  ]);
  const usage = sel ? await mediaUsage(sel.storageKey) : [];
  const can_ = can(u.role as Role, "cms.media");
  const pages = Math.max(1, Math.ceil(total / take));
  const qs = (o: Record<string, string | number>) => `/admin/cms/media?${new URLSearchParams(Object.fromEntries(Object.entries({ q, kind, folder, page, ...o }).filter(([, v]) => v !== "" && v !== 1 && v !== undefined).map(([k, v]) => [k, String(v)])))}`;
  return (
    <>
      <PageTitle title="Media library" description="Images, videos and documents are stored on the media volume, not in the database. SVGs are sanitised, types are checked by content, and images get responsive WebP variants." />
      {process.env.VERCEL && !process.env.CMS_MEDIA_DIR && <p role="status" className="mb-4 rounded-[10px] border border-line-strong bg-[#fff4de] p-3 text-sm">This site runs on Vercel, where the server disk is temporary. Uploaded files can fail to save or disappear after a redeploy. Connect object storage (for example Vercel Blob) before relying on uploads here; until then, images in <code>/public</code> keep working.</p>}
      {can_ && <Panel className="mb-4"><Uploader folder={folder} /><p className="mt-2 text-xs text-muted">Images up to 10 MB, videos up to 100 MB, documents up to 15 MB.</p></Panel>}
      {sel && (
        <Panel title={sel.filename} className="mb-4" action={<Link className="text-sm text-muted" href={qs({ open: "" })}>Close</Link>}>
          <div className="grid gap-5 lg:grid-cols-[16rem_1fr]">
            <div>{sel.kind === "image" ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={mediaUrl(sel.storageKey)} alt={sel.alt ?? ""} className="w-full rounded-[10px] border border-line object-contain" /> : <p className="rounded-[10px] bg-slate-50 p-6 text-sm">{sel.kind} · {sel.mime}</p>}
              <p className="mt-2 break-all text-xs text-muted">{mediaUrl(sel.storageKey)}</p><p className="text-xs text-muted">{sel.mime} · {kb(sel.size)}{sel.width ? ` · ${sel.width}×${sel.height}` : ""}</p>
              <p className="mt-1 text-xs"><Badge tone={Array.isArray(sel.variants) && sel.variants.length ? "ok" : "muted"}>{Array.isArray(sel.variants) && sel.variants.length ? "Responsive variants ready" : "No variants"}</Badge></p></div>
            <div className="space-y-4">
              {can_ ? <ActionForm action={updateMediaAction} refreshOnSuccess className="grid gap-3 sm:grid-cols-2"><input type="hidden" name="id" value={sel.id} />
                <div className="sm:col-span-2"><label className={labelCls} htmlFor="alt">Alt text (describe the image for screen readers)</label><input id="alt" name="alt" defaultValue={sel.alt ?? ""} maxLength={200} className={fieldCls} /></div>
                <div><label className={labelCls} htmlFor="cap">Caption</label><input id="cap" name="caption" defaultValue={sel.caption ?? ""} maxLength={300} className={fieldCls} /></div>
                <div><label className={labelCls} htmlFor="fo">Folder</label><input id="fo" name="folder" defaultValue={sel.folder} maxLength={60} className={fieldCls} /></div>
                <div><Submit variant="secondary">Save details</Submit></div></ActionForm> : null}
              {can_ && <ActionForm action={replaceMediaAction} refreshOnSuccess className="flex flex-wrap items-end gap-3"><input type="hidden" name="id" value={sel.id} /><div><label className={labelCls} htmlFor="rf">Replace file (same type, same URL)</label><input id="rf" type="file" name="file" required className="text-sm" /></div><Submit variant="secondary">Replace</Submit></ActionForm>}
              <div><h3 className="text-sm font-medium">Where it is used</h3>{usage.length ? <ul className="mt-1 list-disc pl-5 text-sm">{usage.map((x) => <li key={`${x.type}${x.id}`}>{x.type}: {x.label}</li>)}</ul> : <p className="text-sm text-muted">Not referenced anywhere — safe to delete.</p>}</div>
              {can_ && <ActionForm action={deleteMediaAction} refreshOnSuccess confirm="Delete this file permanently? This cannot be undone."><input type="hidden" name="id" value={sel.id} /><Submit variant="danger">Delete file</Submit>{usage.length > 0 && <p className="mt-1 text-xs text-muted">Deletion is blocked while the file is in use.</p>}</ActionForm>}
            </div>
          </div>
        </Panel>
      )}
      <Panel>
        <form className="mb-3 flex flex-wrap gap-2" role="search">
          <input name="q" defaultValue={q} placeholder="Search file name or alt text" aria-label="Search media" className={`${fieldCls} max-w-xs`} />
          <select name="kind" defaultValue={kind} aria-label="Type" className={`${fieldCls} max-w-[10rem]`}><option value="">All types</option><option value="image">Images</option><option value="video">Videos</option><option value="document">Documents</option></select>
          <select name="folder" defaultValue={folder} aria-label="Folder" className={`${fieldCls} max-w-[12rem]`}><option value="">All folders</option>{folders.filter((f) => f.folder).map((f) => <option key={f.folder} value={f.folder}>{f.folder} ({f._count})</option>)}</select>
          <button className="h-9 rounded-full border border-line-strong px-4 text-sm">Filter</button>
        </form>
        {rows.length ? <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">{rows.map((m) => (
          <li key={m.id}><Link href={qs({ open: m.id })} className={`block overflow-hidden rounded-[10px] border ${open === m.id ? "border-royal" : "border-line"} hover:border-royal`}>
            {m.kind === "image" ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={/\.(svg|gif)$/i.test(m.storageKey) ? mediaUrl(m.storageKey) : `${mediaUrl(m.storageKey)}?w=480`} alt={m.alt ?? ""} loading="lazy" className="aspect-square w-full object-cover" /> : <span className="flex aspect-square items-center justify-center bg-slate-50 text-xs uppercase text-muted">{m.kind}</span>}
            <span className="block truncate px-2 py-1 text-xs">{m.filename}</span>{m.kind === "image" && !m.alt && <span className="block px-2 pb-1 text-[0.65rem] text-amber-700">No alt text</span>}</Link></li>))}</ul> : <p className="py-6 text-sm text-muted">No media found.</p>}
        <div className="mt-3 flex items-center justify-between text-sm text-muted"><span>{total} file{total === 1 ? "" : "s"}</span><span className="flex gap-3">{page > 1 && <Link className="text-royal" href={qs({ page: page - 1 })}>← Previous</Link>}<span>Page {page} of {pages}</span>{page < pages && <Link className="text-royal" href={qs({ page: page + 1 })}>Next →</Link>}</span></div>
      </Panel>
    </>
  );
}
