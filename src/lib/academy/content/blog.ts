import { authors, categories, type CategorySlug, type Post } from "./blog-types";
import { postsA } from "./posts-a";
import { postsB } from "./posts-b";
import { dbPosts } from "./live";

export { authors, categories };
export type { Post, CategorySlug };

const staticPosts: Post[] = [...postsA, ...postsB];

/** Static articles plus articles published from the admin panel, newest first. */
export async function allPosts(): Promise<Post[]> {
  const live = await dbPosts();
  const bySlug = new Map<string, Post>();
  for (const p of staticPosts) bySlug.set(p.slug, p);
  for (const p of live) bySlug.set(p.slug, p); // admin edits take precedence
  return [...bySlug.values()].sort((a, b) => b.published.localeCompare(a.published));
}
export const staticSlugs = staticPosts.map((p) => p.slug);
export const getAuthor = (slug: string) => authors.find((a) => a.slug === slug);
export const getCategory = (slug: string) => categories.find((c) => c.slug === slug);

export function relatedFrom(all: Post[], post: Post, n = 3) {
  const same = all.filter((p) => p.slug !== post.slug && p.category === post.category);
  const rest = all.filter((p) => p.slug !== post.slug && p.category !== post.category);
  return [...same, ...rest].slice(0, n);
}
export const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
