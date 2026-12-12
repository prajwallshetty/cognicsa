import Link from "next/link";
import { requirePage } from "@/lib/auth/session";
import { db } from "@/lib/prisma";
import { PageTitle, Panel, Badge, Table, th, td, fieldCls } from "@/components/admin/ui";

const STATUSES = ["DRAFT", "IN_REVIEW", "APPROVED", "PUBLISHED", "REJECTED", "ARCHIVED"] as const;

/** Blog articles live in the existing Article model and are edited with the existing editor; this view is a paginated, read-only index so the CMS and the content workflow share one source of truth. */
export default async function BlogIndex({ searchParams }: PageProps<"/admin/cms/blog">) {
  await requirePage("cms.view");
  const sp = await searchParams;
  const q = String(sp.q ?? "").slice(0, 80), status = String(sp.status ?? ""), page = Math.max(1, Number(sp.page) || 1), take = 25;
  const where = { ...((STATUSES as readonly string[]).includes(status) ? { status: status as (typeof STATUSES)[number] } : {}), ...(q ? { OR: [{ title: { contains: q, mode: "insensitive" as const } }, { slug: { contains: q, mode: "insensitive" as const } }] } : {}) };
  const [rows, total] = await Promise.all([
    db().article.findMany({ where, orderBy: { updatedAt: "desc" }, take, skip: (page - 1) * take, select: { id: true, slug: true, title: true, category: true, status: true, source: true, updatedAt: true, publishedAt: true } }),
    db().article.count({ where }),
  ]);
  const pages = Math.max(1, Math.ceil(total / take));
  const href = (p: number) => `/admin/cms/blog?${new URLSearchParams({ ...(q && { q }), ...(status && { status }), page: String(p) })}`;
  return (
    <>
      <PageTitle title="Blog" description="Articles use the existing editorial workflow (draft → review → approve → publish or schedule, with versions, preview, categories and tags). Open an article to archive, restore or delete it. AI drafting stays in the SEO Engine; nothing is duplicated here.">
        <Link href="/admin/seo/content" className="rounded-full bg-royal px-4 py-2 text-sm text-white">New article</Link>
      </PageTitle>
      <Panel>
        <form className="mb-3 flex flex-wrap gap-2" role="search"><input name="q" defaultValue={q} placeholder="Search title or slug" aria-label="Search articles" className={`${fieldCls} max-w-xs`} /><select name="status" defaultValue={status} aria-label="Status" className={`${fieldCls} max-w-[11rem]`}><option value="">All statuses</option>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select><button className="h-9 rounded-full border border-line-strong px-4 text-sm">Filter</button></form>
        {rows.length ? <Table><thead><tr><th className={th}>Article</th><th className={th}>Category</th><th className={th}>Status</th><th className={th}>Source</th><th className={th}>Updated</th></tr></thead><tbody>{rows.map((a) => <tr key={a.id} className="border-t border-line"><td className={td}><Link className="font-medium text-royal hover:underline" href={`/admin/seo/content/${a.id}`}>{a.title}</Link><div className="text-xs text-muted">/blog/{a.slug}</div></td><td className={td}>{a.category}</td><td className={td}><Badge tone={a.status === "PUBLISHED" ? "ok" : a.status === "IN_REVIEW" ? "warn" : "muted"}>{a.status.replace("_", " ")}</Badge></td><td className={td}>{a.source}</td><td className={td}>{a.updatedAt.toISOString().slice(0, 10)}</td></tr>)}</tbody></Table> : <p className="py-6 text-sm text-muted">No articles match.</p>}
        <div className="mt-3 flex items-center justify-between text-sm text-muted"><span>{total} article{total === 1 ? "" : "s"}</span><span className="flex gap-3">{page > 1 && <Link className="text-royal" href={href(page - 1)}>← Previous</Link>}<span>Page {page} of {pages}</span>{page < pages && <Link className="text-royal" href={href(page + 1)}>Next →</Link>}</span></div>
      </Panel>
    </>
  );
}
