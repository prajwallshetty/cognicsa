import type { MetadataRoute } from "next";
import { routes } from "@/lib/routes";
import { site } from "@/lib/site";
import { allPosts } from "@/lib/blog/posts";
import { sitemapPages } from "@/lib/cms/pages";
import { builtInCourseSlugs, builtInServiceSlugs, liveSlugs } from "@/lib/cms/live";
import { coursePath, servicePath } from "@/lib/cms/live-content";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const at = (path: string) => new URL(path, site.url).toString();
  const pages: MetadataRoute.Sitemap = routes.map((r) => ({ url: at(r.path), priority: r.priority, changeFrequency: "monthly" }));
  // Everything below is read from the database and is empty without one, so the sitemap then matches the original site.
  const [posts, cmsPages, services, courses] = await Promise.all([allPosts(), sitemapPages(), liveSlugs("service"), liveSlugs("course")]);
  const known = new Set(pages.map((p) => p.url));
  const extra: MetadataRoute.Sitemap = [
    // Published CMS pages, and services or courses that exist only in the CMS (built-in ones are already listed).
    ...cmsPages.map((p) => ({ url: at(`/${p.slug}`), lastModified: p.updatedAt, priority: 0.5, changeFrequency: "monthly" as const })),
    ...services.filter((s) => !builtInServiceSlugs.has(s)).map((s) => ({ url: at(servicePath(s)), priority: 0.7, changeFrequency: "monthly" as const })),
    ...courses.filter((s) => !builtInCourseSlugs.has(s)).map((s) => ({ url: at(coursePath(s)), priority: 0.7, changeFrequency: "monthly" as const })),
  ].filter((p) => !known.has(p.url));
  if (!posts.length) return [...pages, ...extra];
  return [
    ...pages,
    ...extra,
    { url: at("/blog"), priority: 0.6, changeFrequency: "weekly" },
    ...posts.map((p) => ({ url: at(`/blog/${p.slug}`), lastModified: p.updated ?? p.published, priority: 0.6, changeFrequency: "monthly" as const })),
  ];
}
