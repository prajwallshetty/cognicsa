import "server-only";
import { cacheLife, cacheTag, updateTag } from "next/cache";
import { db } from "@/lib/prisma";
import { safeUrl } from "./sections";
import type { Actor } from "./pages";
import { safeRead } from "./safe-read";

export const MENU_LOCATIONS = ["header", "footer", "mobile", "secondary"] as const;
export type MenuNode = { id?: string; label: string; kind: "page" | "external" | "custom"; pageId?: string | null; url?: string; target?: "_self" | "_blank"; visible?: boolean; children?: MenuNode[] };
const fail = (m: string): never => { throw new Error(m); };
const MAX_DEPTH = 3, MAX_ITEMS = 120;

function cleanTree(nodes: unknown, depth = 1, counter = { n: 0 }): MenuNode[] {
  if (!Array.isArray(nodes)) return [];
  if (depth > MAX_DEPTH) fail(`Menus can be nested at most ${MAX_DEPTH} levels deep.`);
  return nodes.map((raw) => {
    if (++counter.n > MAX_ITEMS) fail(`A menu can have at most ${MAX_ITEMS} items.`);
    const r = (raw ?? {}) as Record<string, unknown>;
    const label = String(r.label ?? "").trim().slice(0, 80) || fail("Every menu item needs a label.");
    const kind = r.kind === "page" || r.kind === "external" ? (r.kind as "page" | "external") : "custom";
    const url = kind === "page" ? "" : safeUrl(r.url);
    if (kind !== "page" && !url) fail(`“${label}” needs a valid link (https://…, /path, mailto: or tel:).`);
    if (kind === "page" && !String(r.pageId ?? "")) fail(`“${label}” needs a page.`);
    return { label, kind, pageId: kind === "page" ? String(r.pageId) : null, url, target: r.target === "_blank" ? "_blank" : "_self", visible: r.visible !== false, children: cleanTree(r.children, depth + 1, counter) };
  });
}

export async function saveMenu(_a: Actor, id: string | null, input: { name: string; location: string; items: unknown }) {
  const name = String(input.name ?? "").trim().slice(0, 80) || fail("Enter a menu name.");
  if (!(MENU_LOCATIONS as readonly string[]).includes(input.location)) fail("Choose where this menu appears.");
  const tree = cleanTree(input.items);
  const pageIds = JSON.stringify(tree).match(/"pageId":"[^"]+"/g)?.map((s) => s.slice(10, -1)) ?? [];
  if (pageIds.length) { const found = await db().cmsPage.count({ where: { id: { in: pageIds } } }); if (found !== new Set(pageIds).size) fail("A linked page no longer exists."); }
  const menu = await db().$transaction(async (tx) => {
    const m = id ? await tx.cmsMenu.update({ where: { id }, data: { name, location: input.location } }) : await tx.cmsMenu.create({ data: { name, location: input.location } });
    await tx.cmsMenuItem.deleteMany({ where: { menuId: m.id } });
    const write = async (nodes: MenuNode[], parentId: string | null) => {
      for (const [i, n] of nodes.entries()) {
        const row = await tx.cmsMenuItem.create({ data: { menuId: m.id, parentId, label: n.label, kind: n.kind, pageId: n.pageId ?? null, url: n.url ?? "", target: n.target ?? "_self", visible: n.visible !== false, sortOrder: i } });
        if (n.children?.length) await write(n.children, row.id);
      }
    };
    await write(tree, null);
    return m;
  });
  updateTag("cms-menus");
  return menu;
}

/** Activating a menu deactivates the others at the same location. An inactive menu never changes the public site. */
export async function setMenuActive(_a: Actor, id: string, active: boolean) {
  const m = await db().cmsMenu.findUnique({ where: { id } });
  if (!m) return fail("Menu not found.");
  await db().$transaction([
    ...(active ? [db().cmsMenu.updateMany({ where: { location: m.location, id: { not: id } }, data: { active: false } })] : []),
    db().cmsMenu.update({ where: { id }, data: { active } }),
  ]);
  updateTag("cms-menus");
}

export async function deleteMenu(_a: Actor, id: string) {
  const m = await db().cmsMenu.findUnique({ where: { id } });
  if (!m) return fail("Menu not found.");
  if (m.active) fail("This menu is live on the website. Deactivate it first.");
  await db().cmsMenu.delete({ where: { id } });
  updateTag("cms-menus");
}

export async function menuTree(id: string): Promise<MenuNode[]> {
  const items = await db().cmsMenuItem.findMany({ where: { menuId: id }, orderBy: [{ parentId: "asc" }, { sortOrder: "asc" }] });
  const build = (parent: string | null): MenuNode[] => items.filter((i) => i.parentId === parent).sort((a, b) => a.sortOrder - b.sortOrder).map((i) => ({ id: i.id, label: i.label, kind: i.kind as MenuNode["kind"], pageId: i.pageId, url: i.url, target: i.target as "_self" | "_blank", visible: i.visible, children: build(i.id) }));
  return build(null);
}

export type PublicLink = { label: string; href: string; external: boolean; children: PublicLink[] };

/** The live menu for a location, with page links resolved to their public URLs (unpublished pages are left out). Null when none is active. */
export async function publicMenu(location: string): Promise<PublicLink[] | null> {
  "use cache";
  cacheTag("cms-menus", "cms-pages");
  cacheLife("minutes");
  return safeRead("menu", null, async () => {
    const m = await db().cmsMenu.findFirst({ where: { location, active: true } });
    if (!m) return null;
    const items = await db().cmsMenuItem.findMany({ where: { menuId: m.id, visible: true }, orderBy: { sortOrder: "asc" } });
    const pageIds = items.map((i) => i.pageId).filter((x): x is string => !!x);
    const pages = pageIds.length ? await db().cmsPage.findMany({ where: { id: { in: pageIds }, OR: [{ status: "PUBLISHED" }, { status: "SCHEDULED", scheduledAt: { lte: new Date() } }] }, select: { id: true, slug: true } }) : [];
    const slugOf = new Map(pages.map((p) => [p.id, p.slug]));
    const build = (parent: string | null): PublicLink[] => items.filter((i) => i.parentId === parent).flatMap((i) => {
      const href = i.kind === "page" ? (slugOf.has(i.pageId ?? "") ? `/${slugOf.get(i.pageId!)}` : null) : i.url;
      if (!href) return [];
      return [{ label: i.label, href, external: i.target === "_blank" || /^https?:\/\//i.test(href), children: build(i.id) }];
    });
    return build(null);
  });
}
