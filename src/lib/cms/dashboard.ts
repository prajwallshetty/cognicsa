import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/lib/prisma";
import { storageUsage } from "./media";

/** Dashboard summary: every figure is a database count. Cached for a minute and invalidated with the content tags. */
export async function cmsDashboard() {
  "use cache";
  cacheTag("cms-pages", "cms-entries", "cms-forms", "cms-menus", "cms-media");
  cacheLife("minutes");
  const c = db();
  const [byStatus, articles, articleReview, media, storage, subsNew, subsTotal, recent, activity, entries, pendingEntries, events, menusActive] = await Promise.all([
    c.cmsPage.groupBy({ by: ["status"], _count: true }),
    c.article.count({ where: { status: "PUBLISHED" } }),
    c.article.count({ where: { status: "IN_REVIEW" } }),
    c.cmsMedia.count(),
    storageUsage(),
    c.cmsSubmission.count({ where: { status: "NEW" } }),
    c.cmsSubmission.count(),
    c.cmsPage.findMany({ orderBy: { updatedAt: "desc" }, take: 6, select: { id: true, title: true, slug: true, status: true, updatedAt: true, updatedBy: true } }),
    c.cmsRevision.findMany({ orderBy: { createdAt: "desc" }, take: 10, select: { id: true, kind: true, targetId: true, version: true, status: true, note: true, authorEmail: true, createdAt: true } }),
    c.cmsEntry.groupBy({ by: ["type"], _count: true }),
    c.cmsEntry.count({ where: { status: "DRAFT" } }),
    c.cmsEvent.count({ where: { consumedAt: null } }),
    c.cmsMenu.count({ where: { active: true } }),
  ]);
  const n = (s: string) => byStatus.find((x) => x.status === s)?._count ?? 0;
  return {
    pages: { published: n("PUBLISHED"), draft: n("DRAFT"), review: n("IN_REVIEW"), scheduled: n("SCHEDULED"), archived: n("ARCHIVED") },
    articles, articleReview, media, storage, submissions: { new: subsNew, total: subsTotal }, recent, activity,
    entries: Object.fromEntries(entries.map((e) => [e.type, e._count])), pendingEntries, pendingEvents: events, menusActive,
    generatedAt: new Date().toISOString(),
  };
}
