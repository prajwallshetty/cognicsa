import { cacheLife, cacheTag } from "next/cache";
import { db, hasDb } from "@/lib/prisma";
import type { Post, CategorySlug, Section } from "./blog-types";

/**
 * Database-backed content read by the public site. All reads are cached and
 * tagged, so publishing/approving in the admin panel updates the public pages
 * immediately (updateTag) and, as a safety net, within minutes (cacheLife).
 * Without a database these return empty results and the site serves static content only.
 */
export async function dbPosts(): Promise<Post[]> {
  "use cache";
  cacheTag("posts");
  cacheLife("minutes");
  if (!hasDb) return [];
  const rows = await db().article.findMany({ where: { status: "PUBLISHED" }, orderBy: { publishedAt: "desc" } });
  return rows.map((a) => ({
    slug: a.slug,
    title: a.title,
    metaTitle: a.metaTitle ?? undefined,
    description: a.description,
    category: a.category as CategorySlug,
    author: a.authorSlug,
    published: (a.publishedAt ?? a.createdAt).toISOString().slice(0, 10),
    updated: a.updatedAt.toISOString().slice(0, 10),
    readMinutes: a.readMinutes,
    courseSlug: a.courseSlug,
    intro: a.intro,
    sections: a.sections as unknown as Section[],
    faqs: (a.faqs as { q: string; a: string }[] | null) ?? undefined,
    reviewedBy: a.reviewedBy,
    isDb: true,
  }));
}

export type Override = { title?: string; description?: string };

export async function pageOverride(path: string): Promise<Override | null> {
  "use cache";
  cacheTag("seo-overrides");
  cacheLife("minutes");
  if (!hasDb) return null;
  const r = await db().pageOverride.findUnique({ where: { path } });
  return r ? { title: r.title ?? undefined, description: r.description ?? undefined } : null;
}

export type ApprovedLink = { toPath: string; anchor: string };

export async function approvedLinks(fromPath: string): Promise<ApprovedLink[]> {
  "use cache";
  cacheTag("links");
  cacheLife("minutes");
  if (!hasDb) return [];
  const rows = await db().linkSuggestion.findMany({ where: { fromPath, status: { in: ["APPROVED", "APPLIED"] } } });
  return rows.map((r) => ({ toPath: r.toPath, anchor: r.anchor }));
}
