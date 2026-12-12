import { notFound } from "next/navigation";
import { requirePage } from "@/lib/auth/session";
import { can, type Role } from "@/lib/auth/permissions";
import { db } from "@/lib/prisma";
import { entryDef } from "@/lib/cms/entry-types";
import { entryUrl, reusableUsage } from "@/lib/cms/entries";
import { PageTitle } from "@/components/admin/ui";
import { EntryEditor } from "./editor";

export function generateStaticParams() { return [{ type: "service", id: "new" }]; }

export default async function EntryPage({ params }: PageProps<"/admin/cms/[type]/[id]">) {
  const u = await requirePage("cms.view");
  const { type, id } = await params;
  const def = entryDef(type);
  if (!def) notFound();
  const row = id === "new" ? null : await db().cmsEntry.findUnique({ where: { id } });
  if (id !== "new" && (!row || row.type !== type)) notFound();
  const usage = row && type === "reusable" ? await reusableUsage(row.id) : [];
  const role = u.role as Role;
  return (
    <>
      <PageTitle title={row ? row.title : `New ${def!.label.toLowerCase()}`} description={def!.description} />
      <EntryEditor key={row?.id ?? "new"} def={def!} liveUrl={row && (type === "service" || type === "course") ? entryUrl(type, row.slug) : undefined} entry={row ? { id: row.id, title: row.title, slug: row.slug, status: row.status, sortOrder: row.sortOrder, version: row.version, data: row.data as Record<string, unknown> } : null} usage={usage.map((x) => ({ type: "page", id: x.id, label: x.title }))} caps={{ edit: can(role, "cms.edit"), publish: can(role, "cms.publish") }} />
    </>
  );
}
