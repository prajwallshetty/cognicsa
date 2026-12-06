import type { MetadataRoute } from "next";
import { routes } from "@/lib/routes";
import { site } from "@/lib/site";
import { allPosts } from "@/lib/blog/posts";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages: MetadataRoute.Sitemap = routes.map((r) => ({ url: new URL(r.path, site.url).toString(), priority: r.priority, changeFrequency: "monthly" }));
  // Articles published from the admin panel (empty without a database, so the sitemap matches the original site).
  const posts = await allPosts();
  if (!posts.length) return pages;
  return [
    ...pages,
    { url: new URL("/blog", site.url).toString(), priority: 0.6, changeFrequency: "weekly" },
    ...posts.map((p) => ({ url: new URL(`/blog/${p.slug}`, site.url).toString(), lastModified: p.updated ?? p.published, priority: 0.6, changeFrequency: "monthly" as const })),
  ];
}
