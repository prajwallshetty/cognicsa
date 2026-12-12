import "server-only";
import { cacheLife, cacheTag, revalidateTag, updateTag } from "next/cache";
import { db } from "@/lib/prisma";
import { routes } from "@/lib/routes";
import { can, type Role } from "@/lib/auth/permissions";
import { diffSnapshots, normalizeSlug, slugProblem, type Snapshot } from "./rules";
import { sanitizeHtml } from "./sanitize";
import { validateSections, type Section } from "./sections";
import { emitContentChange } from "./events";
import { safeRead } from "./safe-read";

export type Actor = { email: string; role: Role };
export const PAGE_STATUSES = ["DRAFT", "IN_REVIEW", "SCHEDULED", "PUBLISHED", "ARCHIVED"] as const;
export type PageStatus = (typeof PAGE_STATUSES)[number];
export type PageInput = { title: string; slug: string; description?: string; metaTitle?: string; ogImage?: string; parentId?: string | null; visibility?: string; sections: unknown };

const fail = (m: string): never => { throw new Error(m); };
const clip = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);
const tagFor = (slug: string) => `cms-page:${slug}`;

/** Every path the application already serves, so a CMS page can never shadow one. */
async function takenPaths(excludeId?: string) {
  const own = await db().cmsPage.findMany({ where: excludeId ? { id: { not: excludeId } } : undefined, select: { slug: true } });
  return [...routes.map((r) => r.path), ...own.map((p) => `/${p.slug}`)];
}

export function snapshotOf(p: { title: string; slug: string; description: string | null; metaTitle: string | null; ogImage: string | null; status: string; visibility: string; parentId: string | null; sections: unknown }): Snapshot {
  return { title: p.title, slug: p.slug, description: p.description, metaTitle: p.metaTitle, ogImage: p.ogImage, status: p.status, visibility: p.visibility, parentId: p.parentId, sections: (p.sections ?? []) as Snapshot["sections"] };
}

async function writeRevision(pageId: string, version: number, snap: Snapshot, changes: unknown, status: string, by: string, note?: string) {
  await db().cmsRevision.create({ data: { kind: "page", targetId: pageId, version, snapshot: snap as never, changes: changes as never, status, authorEmail: by, note } });
}

async function assertParent(parentId: string | null | undefined, selfId?: string) {
  if (!parentId) return null;
  if (parentId === selfId) fail("A page cannot be its own parent.");
  // walk up: no cycles
  let cur: string | null = parentId, hops = 0;
  while (cur && hops++ < 10) {
    if (cur === selfId) fail("That parent would create a loop in the page hierarchy.");
    const p: { parentId: string | null } | null = await db().cmsPage.findUnique({ where: { id: cur }, select: { parentId: true } });
    if (!p) fail("The parent page no longer exists.");
    cur = p!.parentId;
  }
  return parentId;
}

function clean(input: PageInput) {
  const v = validateSections(input.sections, sanitizeHtml);
  if (!v.ok) fail(v.error);
  const title = clip(input.title, 160) || fail("Enter a page title.");
  return {
    title,
    description: clip(input.description, 320) || null,
    metaTitle: clip(input.metaTitle, 120) || null,
    ogImage: /^(\/media\/[\w/.\-]+|\/[\w/.\-]+|https:\/\/[^\s<>"']+)$/.test(clip(input.ogImage, 500)) ? clip(input.ogImage, 500) : null,
    visibility: input.visibility === "UNLISTED" ? "UNLISTED" : "PUBLIC",
    sections: (v as { ok: true; sections: Section[] }).sections,
  };
}

export async function createPage(a: Actor, input: PageInput) {
  const slug = normalizeSlug(input.slug || input.title);
  const problem = slugProblem(slug, await takenPaths());
  if (problem) fail(problem);
  const c = clean(input);
  const parentId = await assertParent(input.parentId);
  const row = await db().cmsPage.create({ data: { slug, ...c, sections: c.sections as never, parentId, createdBy: a.email, updatedBy: a.email } });
  await writeRevision(row.id, 1, snapshotOf(row), [{ field: "page", before: "—", after: "created" }], "DRAFT", a.email, "Created");
  return row;
}

/** Saves the working draft. Published content is untouched until the page is published again. */
export async function savePage(a: Actor, id: string, input: PageInput, expectedVersion?: number) {
  const cur = await db().cmsPage.findUnique({ where: { id } });
  if (!cur) fail("Page not found.");
  if (expectedVersion != null && cur!.version !== expectedVersion) fail("This page was changed by someone else since you opened it. Reload to see their changes.");
  if (cur!.status === "ARCHIVED") fail("Archived pages cannot be edited. Restore it to Draft first.");
  const slug = normalizeSlug(input.slug);
  if (slug !== cur!.slug) {
    const problem = slugProblem(slug, await takenPaths(id));
    if (problem) fail(problem);
  }
  const c = clean(input);
  const parentId = await assertParent(input.parentId, id);
  // Editing a page that is in review sends it back to draft: the reviewer approved a specific version.
  const status = cur!.status === "IN_REVIEW" ? "DRAFT" : cur!.status;
  const next = { ...c, slug, parentId, status };
  const changes = diffSnapshots(snapshotOf(cur!), snapshotOf({ ...next, sections: c.sections }));
  if (!changes.length) return cur!;
  const version = cur!.version + 1;
  const row = await db().cmsPage.update({ where: { id }, data: { ...next, sections: c.sections as never, version, updatedBy: a.email } });
  await writeRevision(id, version, snapshotOf(row), changes, row.status, a.email);
  updateTag(tagFor(cur!.slug)); updateTag("cms-pages");
  return row;
}

type Transition = "submit" | "reject" | "publish" | "schedule" | "unpublish" | "archive" | "restore";

export async function transitionPage(a: Actor, id: string, t: Transition, opts: { scheduledAt?: Date; note?: string } = {}) {
  const cur = await db().cmsPage.findUnique({ where: { id } });
  if (!cur) fail("Page not found.");
  const p = cur!;
  const publisher = can(a.role, "cms.publish");
  const need = () => { if (!publisher) fail("Only a Content Manager or Super Admin can do this."); };
  let data: Record<string, unknown> = {};
  let event = false;
  switch (t) {
    case "submit":
      if (!["DRAFT"].includes(p.status) && !(p.status === "PUBLISHED" && p.version > (p.publishedVersion ?? 0))) fail("Only a draft (or a live page with unpublished changes) can be sent for review.");
      data = { status: p.status === "PUBLISHED" ? "PUBLISHED" : "IN_REVIEW", reviewNote: "submitted" };
      break;
    case "reject": need(); data = { status: "DRAFT", reviewNote: clip(opts.note, 300) || "Changes requested" }; break;
    case "publish": {
      need();
      if (p.status === "ARCHIVED") fail("Restore the page before publishing.");
      const snap = snapshotOf(p);
      data = { status: "PUBLISHED", published: { ...snap, publishedFrom: p.version } as never, publishedVersion: p.version, publishedAt: new Date(), scheduledAt: null, reviewNote: null };
      event = true; break;
    }
    case "schedule": {
      need();
      if (!opts.scheduledAt || opts.scheduledAt.getTime() < Date.now() + 30_000) fail("Choose a time in the future.");
      if (p.status === "PUBLISHED" || p.status === "ARCHIVED") fail("Only drafts and pages in review can be scheduled. Unpublish a live page first, or publish changes now.");
      data = { status: "SCHEDULED", scheduledAt: opts.scheduledAt, published: { ...snapshotOf(p), publishedFrom: p.version } as never, publishedVersion: p.version };
      event = true; break;
    }
    case "unpublish": need(); if (!["PUBLISHED", "SCHEDULED"].includes(p.status)) fail("This page is not live."); data = { status: "DRAFT", published: null, publishedVersion: null, scheduledAt: null }; event = true; break;
    case "archive": need(); data = { status: "ARCHIVED", published: null, publishedVersion: null, scheduledAt: null }; event = true; break;
    case "restore": need(); if (p.status !== "ARCHIVED") fail("Only archived pages can be restored."); data = { status: "DRAFT" }; break;
  }
  const version = p.version + 1;
  const row = await db().cmsPage.update({ where: { id }, data: { ...data, version, updatedBy: a.email } as never });
  await writeRevision(id, version, snapshotOf(row), [{ field: "status", before: p.status, after: row.status }], row.status, a.email, `${t}${opts.note ? `: ${opts.note}` : ""}`);
  updateTag(tagFor(p.slug)); updateTag("cms-pages");
  if (event) await emitContentChange("page", id, `/${p.slug}`, row.status);
  return row;
}

/** Restores an earlier version into the working draft (a new version; published content is untouched). */
export async function restoreRevision(a: Actor, id: string, version: number) {
  const rev = await db().cmsRevision.findUnique({ where: { kind_targetId_version: { kind: "page", targetId: id, version } } });
  if (!rev) fail("That version no longer exists.");
  const s = rev!.snapshot as Snapshot;
  const cur = await db().cmsPage.findUnique({ where: { id } });
  if (!cur) fail("Page not found.");
  return savePage(a, id, { title: s.title ?? cur!.title, slug: cur!.slug, description: s.description ?? "", metaTitle: s.metaTitle ?? "", ogImage: s.ogImage ?? "", parentId: cur!.parentId, visibility: s.visibility, sections: s.sections ?? [] });
}

export async function duplicatePage(a: Actor, id: string) {
  const p = await db().cmsPage.findUnique({ where: { id } });
  if (!p) fail("Page not found.");
  let slug = `${p!.slug}-copy`, n = 2;
  const taken = new Set((await takenPaths()).map((x) => x.slice(1)));
  while (taken.has(slug)) slug = `${p!.slug}-copy-${n++}`;
  return createPage(a, { title: `${p!.title} (copy)`, slug, description: p!.description ?? "", metaTitle: p!.metaTitle ?? "", ogImage: p!.ogImage ?? "", parentId: p!.parentId, visibility: p!.visibility, sections: p!.sections });
}

export async function deletePage(a: Actor, id: string) {
  if (!can(a.role, "cms.publish")) fail("Only a Content Manager or Super Admin can delete pages.");
  const p = await db().cmsPage.findUnique({ where: { id }, include: { _count: { select: { children: true } } } });
  if (!p) fail("Page not found.");
  if (p!.status === "PUBLISHED" || p!.status === "SCHEDULED") fail("Unpublish or archive the page before deleting it.");
  if (p!._count.children) fail("This page has child pages. Move or delete them first.");
  const inMenus = await db().cmsMenuItem.count({ where: { pageId: id } });
  if (inMenus) fail(`This page is used by ${inMenus} menu item(s). Remove them first.`);
  await db().cmsPage.delete({ where: { id } });
  await db().cmsRevision.deleteMany({ where: { kind: "page", targetId: id } });
  updateTag(tagFor(p!.slug)); updateTag("cms-pages");
}

export async function listPages(opts: { q?: string; status?: string; page?: number; take?: number }) {
  const take = opts.take ?? 25;
  const where = { ...(opts.status && (PAGE_STATUSES as readonly string[]).includes(opts.status) ? { status: opts.status } : {}), ...(opts.q ? { OR: [{ title: { contains: opts.q, mode: "insensitive" as const } }, { slug: { contains: opts.q, mode: "insensitive" as const } }] } : {}) };
  const [rows, total] = await Promise.all([
    db().cmsPage.findMany({ where, orderBy: { updatedAt: "desc" }, take, skip: ((opts.page ?? 1) - 1) * take, select: { id: true, slug: true, title: true, status: true, visibility: true, version: true, publishedVersion: true, scheduledAt: true, updatedAt: true, updatedBy: true, parentId: true } }),
    db().cmsPage.count({ where }),
  ]);
  return { rows, total, take };
}

/** What the public site renders for a path: the published snapshot (or a scheduled one whose time has come). Cached and tag-invalidated. */
export async function getPublicPage(slug: string) {
  "use cache";
  cacheTag(tagFor(slug), "cms-pages");
  cacheLife("minutes");
  return safeRead("page", null, async () => {
    const p = await db().cmsPage.findUnique({ where: { slug }, select: { id: true, status: true, scheduledAt: true, published: true, visibility: true, publishedAt: true, updatedAt: true } });
    // A scheduled page must appear on time without anyone touching the cache: re-check at least once a minute (sooner when the time is near).
    if (p?.status === "SCHEDULED" && p.scheduledAt) cacheLife({ stale: 0, revalidate: Math.max(1, Math.min(60, Math.ceil((p.scheduledAt.getTime() - Date.now()) / 1000))), expire: 300 });
    if (!p || !p.published) return null;
    const live = p.status === "PUBLISHED" || (p.status === "SCHEDULED" && p.scheduledAt != null && p.scheduledAt.getTime() <= Date.now());
    if (!live) return null;
    const s = p.published as unknown as Snapshot;
    return { id: p.id, slug, title: s.title ?? "", description: s.description ?? null, metaTitle: s.metaTitle ?? null, ogImage: s.ogImage ?? null, sections: (s.sections ?? []) as Section[], visibility: p.visibility, updatedAt: p.updatedAt.toISOString() };
  });
}

/** Published, indexable CMS pages for the sitemap (cached; empty without a database). */
export async function sitemapPages() {
  "use cache";
  cacheTag("cms-pages");
  cacheLife("hours");
  return safeRead("sitemap pages", [] as { slug: string; updatedAt: Date }[], () =>
    db().cmsPage.findMany({ where: { status: "PUBLISHED", visibility: "PUBLIC" }, select: { slug: true, updatedAt: true }, orderBy: { slug: "asc" }, take: 1000 }),
  );
}

/** Marks scheduled pages whose time has passed as published (the public site already serves them; this keeps the admin status honest). */
export async function promoteDue(): Promise<number> {
  const due = await db().cmsPage.findMany({ where: { status: "SCHEDULED", scheduledAt: { lte: new Date() } }, select: { id: true, slug: true } });
  for (const d of due) {
    await db().cmsPage.update({ where: { id: d.id }, data: { status: "PUBLISHED", publishedAt: new Date() } });
    revalidateTag(tagFor(d.slug), "max");
    revalidateTag("cms-pages", "max");
    await emitContentChange("page", d.id, `/${d.slug}`, "PUBLISHED");
  }
  return due.length;
}

/** Server Actions only (updateTag). */
export const pageTree = async () => db().cmsPage.findMany({ select: { id: true, slug: true, title: true, parentId: true, status: true }, orderBy: { slug: "asc" }, take: 500 });
