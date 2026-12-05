import { authors, categories, type CategorySlug, type Post } from "./blog-types";
import { postsA } from "./posts-a";
import { postsB } from "./posts-b";

export { authors, categories };
export type { Post, CategorySlug };

export const posts: Post[] = [...postsA, ...postsB].sort((a, b) => b.published.localeCompare(a.published));
export const getPost = (slug: string) => posts.find((p) => p.slug === slug);
export const getAuthor = (slug: string) => authors.find((a) => a.slug === slug);
export const getCategory = (slug: string) => categories.find((c) => c.slug === slug);
export const postsInCategory = (slug: string) => posts.filter((p) => p.category === slug);

export function relatedPosts(post: Post, n = 3) {
  const same = posts.filter((p) => p.slug !== post.slug && p.category === post.category);
  const rest = posts.filter((p) => p.slug !== post.slug && p.category !== post.category);
  return [...same, ...rest].slice(0, n);
}
export const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
