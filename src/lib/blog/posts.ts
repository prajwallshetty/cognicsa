import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db, hasDb } from "@/lib/prisma";
import type { Post, Section } from "./types";

export * from "./types";

/**
 * Database-backed content read by the public website. Reads are cached and tagged, so publishing or approving in
 * the admin panel updates the website straight away. They never throw: without a database, or with one that is
 * unreachable or not yet migrated, they return nothing and the website renders exactly as it does without a blog.
 */
export async function allPosts(): Promise<Post[]> {
  "use cache";
  cacheTag("posts");
  cacheLife("minutes");
  if (!hasDb) return [];
  try {
    const rows = await db().article.findMany({ where: { status: "PUBLISHED" }, orderBy: { publishedAt: "desc" } });
    return rows.map((a) => ({
      slug: a.slug,
      title: a.title,
      metaTitle: a.metaTitle ?? undefined,
      description: a.description,
      category: a.category,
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
      references: ((a.sources as { title?: string; url?: string }[] | null) ?? []).flatMap((s) => (s.url && /^https?:\/\//.test(s.url) ? [{ title: s.title || s.url, url: s.url }] : [])),
      image: a.imageUrl ? { url: a.imageUrl, alt: a.imageAlt ?? "", credit: a.imageCredit ?? "" } : undefined,
    }));
  } catch (e) {
    console.error("[blog] could not read published articles:", e instanceof Error ? e.message.split("\n").filter(Boolean).pop() : e);
    return [];
  }
}

/** Articles are all database-backed; there are no built-in articles. Kept for the growth engine's API. */
export const staticSlugs: string[] = [];

export function relatedFrom(all: Post[], post: Post, n = 3) {
  const same = all.filter((p) => p.slug !== post.slug && p.category === post.category);
  const rest = all.filter((p) => p.slug !== post.slug && p.category !== post.category);
  return [...same, ...rest].slice(0, n);
}
