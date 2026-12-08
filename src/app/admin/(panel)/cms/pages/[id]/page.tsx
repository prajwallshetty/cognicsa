import { notFound } from "next/navigation";
import { requirePage } from "@/lib/auth/session";
import { can, type Role } from "@/lib/auth/permissions";
import { db } from "@/lib/prisma";
import { pageTree } from "@/lib/cms/pages";
import type { Section } from "@/lib/cms/sections";
import { PageEditor } from "./editor";

export default async function EditPage({ params }: PageProps<"/admin/cms/pages/[id]">) {
  const u = await requirePage("cms.view");
  const { id } = await params;
  const [p, revs, tree, reusable] = await Promise.all([
    db().cmsPage.findUnique({ where: { id } }),
    db().cmsRevision.findMany({ where: { kind: "page", targetId: id }, orderBy: { version: "desc" }, take: 40, select: { version: true, status: true, authorEmail: true, note: true, changes: true, createdAt: true } }),
    pageTree(),
    db().cmsEntry.findMany({ where: { type: "reusable", status: "PUBLISHED" }, select: { id: true, title: true }, orderBy: { title: "asc" }, take: 200 }),
  ]);
  if (!p) notFound();
  const role = u.role as Role;
  return (
    <PageEditor
      key={`${p.id}-${p.version}`}
      page={{ id: p.id, title: p.title, slug: p.slug, description: p.description ?? "", metaTitle: p.metaTitle ?? "", ogImage: p.ogImage ?? "", visibility: p.visibility, parentId: p.parentId, status: p.status, version: p.version, publishedVersion: p.publishedVersion, scheduledAt: p.scheduledAt?.toISOString() ?? null, reviewNote: p.reviewNote ?? null, sections: (p.sections ?? []) as unknown as Section[] }}
      revisions={revs.map((r) => ({ version: r.version, status: r.status ?? "", by: r.authorEmail, note: r.note, changes: (r.changes ?? []) as { field: string; before: string; after: string }[], at: r.createdAt.toISOString() }))}
      parents={tree.filter((t) => t.id !== p.id)}
      reusable={reusable}
      caps={{ edit: can(role, "cms.edit"), publish: can(role, "cms.publish") }}
    />
  );
}
