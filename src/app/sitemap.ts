import type { MetadataRoute } from "next";
import { courses } from "@/lib/academy/content/courses";
import { workshops } from "@/lib/academy/content/workshops";
import { allPosts, authors, categories } from "@/lib/academy/content/blog";
import { faculty } from "@/lib/academy/content/people";
import { routes as companyRoutes } from "@/lib/routes";
import { absoluteUrl } from "@/lib/academy/site";

const BUILD_DATE = new Date("2026-12-05");

/** Only indexable pages. Thin pages (e.g. faculty with no profiles) are left out until they have content. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const posts = await allPosts();
  const e = (path: string, priority: number, lastModified: Date = BUILD_DATE): MetadataRoute.Sitemap[number] => ({ url: absoluteUrl(path), lastModified, priority, changeFrequency: "monthly" });
  return [
    e("/", 1),
    e("/courses", 0.9),
    ...courses.map((c) => e(`/courses/${c.slug}`, 0.9)),
    e("/workshops", 0.7),
    ...workshops.map((w) => e(`/workshops/${w.slug}`, 0.7)),
    e("/projects", 0.6),
    ...(faculty.length ? [e("/faculty", 0.5)] : []),
    e("/blog", 0.7),
    ...categories.map((c) => e(`/blog/category/${c.slug}`, 0.4)),
    ...authors.map((a) => e(`/blog/author/${a.slug}`, 0.3)),
    ...posts.map((p) => e(`/blog/${p.slug}`, 0.6, new Date(p.updated ?? p.published))),
    e("/about", 0.5),
    e("/admissions", 0.8),
    e("/contact", 0.6),
    e("/privacy", 0.2),
    e("/terms", 0.2),
    ...companyRoutes.map((r) => e(r.path, r.priority)),
  ];
}
