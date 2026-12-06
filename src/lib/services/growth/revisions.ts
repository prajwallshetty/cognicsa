import "server-only";
import { db } from "@/lib/prisma";
import { allPosts } from "@/lib/academy/content/blog";
import { bust } from "./cache";

export async function snapshotArticle(id: string, by: string, note: string) {
  const a = await db().article.findUniqueOrThrow({ where: { id } });
  const last = await db().articleRevision.findFirst({ where: { articleId: id }, orderBy: { version: "desc" } });
  const { qualityReport: _q, structuredData: _s, ...snap } = a;
  void _q; void _s;
  const rev = await db().articleRevision.create({ data: { articleId: id, version: (last?.version ?? 0) + 1, snapshot: JSON.parse(JSON.stringify(snap)), note, authorEmail: by } });
  return rev.version;
}

/** Built-in (code) articles become editable CMS articles the first time they are changed. The database copy takes precedence on the site. */
export async function adoptArticle(slug: string, by: string) {
  const existing = await db().article.findUnique({ where: { slug } });
  if (existing) return existing;
  const p = (await allPosts()).find((x) => x.slug === slug);
  if (!p) throw new Error("Article not found.");
  const a = await db().article.create({
    data: { slug, title: p.title, metaTitle: p.metaTitle ?? null, description: p.description, category: p.category, authorSlug: p.author, intro: p.intro, sections: p.sections as never, faqs: (p.faqs ?? null) as never, courseSlug: p.courseSlug, status: "PUBLISHED", source: "MANUAL", readMinutes: p.readMinutes, publishedAt: new Date(p.published), reviewedBy: p.reviewedBy },
  });
  await snapshotArticle(a.id, by, "Imported built-in article (original version)");
  return a;
}

type Snap = { title: string; metaTitle: string | null; description: string; intro: string; sections: unknown; faqs: unknown; category: string; courseSlug: string; targetKeyword: string | null; readMinutes: number };

/** Restores a previous version as a NEW revision, so history is never lost. */
export async function restoreRevision(articleId: string, version: number, by: string) {
  const rev = await db().articleRevision.findUniqueOrThrow({ where: { articleId_version: { articleId, version } } });
  const s = rev.snapshot as unknown as Snap;
  const a = await db().article.update({
    where: { id: articleId },
    data: { title: s.title, metaTitle: s.metaTitle, description: s.description, intro: s.intro, sections: s.sections as never, faqs: (s.faqs ?? null) as never, category: s.category, courseSlug: s.courseSlug, targetKeyword: s.targetKeyword, readMinutes: s.readMinutes },
  });
  await snapshotArticle(articleId, by, `Rolled back to v${version}`);
  if (a.status === "PUBLISHED") bust("posts", "links");
  return a;
}
