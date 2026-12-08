import Link from "next/link";
import { requirePage } from "@/lib/auth/session";
import { can, type Role } from "@/lib/auth/permissions";
import { db } from "@/lib/prisma";
import { menuTree } from "@/lib/cms/menus";
import { PageTitle, Panel, Badge } from "@/components/admin/ui";
import { MenuEditor } from "./editor";

export default async function Navigation({ searchParams }: PageProps<"/admin/cms/navigation">) {
  const u = await requirePage("cms.view");
  const sp = await searchParams;
  const id = String(sp.id ?? ""), role = u.role as Role;
  const [menus, pages, sel] = await Promise.all([
    db().cmsMenu.findMany({ orderBy: [{ location: "asc" }, { name: "asc" }], take: 100 }),
    db().cmsPage.findMany({ select: { id: true, title: true, slug: true }, orderBy: { title: "asc" }, take: 500 }),
    id && id !== "new" ? db().cmsMenu.findUnique({ where: { id } }) : null,
  ]);
  const items = sel ? await menuTree(sel.id) : [];
  return (
    <>
      <PageTitle title="Navigation" description="Header, footer, mobile and secondary menus with nested items. The website’s built-in navigation is used until you make a menu live at that location; deactivating restores it instantly." />
      <div className="grid gap-4 lg:grid-cols-[16rem_1fr]">
        <Panel title="Menus">
          <ul className="space-y-1 text-sm">{menus.map((m) => <li key={m.id}><Link href={`/admin/cms/navigation?id=${m.id}`} className={`flex items-center justify-between rounded-[8px] px-2 py-1.5 ${m.id === id ? "bg-royal-soft text-royal" : "hover:bg-slate-50"}`}><span>{m.name}<span className="block text-xs text-muted">{m.location}</span></span>{m.active && <Badge tone="ok">Live</Badge>}</Link></li>)}</ul>
          {!menus.length && <p className="text-sm text-muted">No menus yet — the built-in navigation is in use.</p>}
          {can(role, "cms.edit") && <Link href="/admin/cms/navigation?id=new" className="mt-3 inline-block text-sm text-royal">+ New menu</Link>}
        </Panel>
        <Panel title={sel ? sel.name : id === "new" ? "New menu" : "Choose a menu"}>
          {sel || id === "new" ? <MenuEditor key={sel?.id ?? "new"} menu={{ id: sel?.id ?? null, name: sel?.name ?? "", location: sel?.location ?? "header", active: sel?.active ?? false, items }} pages={pages} canEdit={can(role, "cms.edit")} canPublish={can(role, "cms.publish")} /> : <p className="text-sm text-muted">Select a menu on the left or create a new one.</p>}
        </Panel>
      </div>
    </>
  );
}
