import "server-only";
import type { Metadata } from "next";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/lib/prisma";
import { capabilities } from "@/lib/content/technologies";
import { programmes } from "@/lib/content/programmes";
import { pageMetadata } from "@/lib/seo";
import { safeRead } from "./safe-read";
import { liveCapability, liveProgramme, type LiveEntry } from "./live-content";

/**
 * The published CMS entry behind a service or course page (cached, invalidated with the "cms-entries" tag). Returns
 * plain data only; merging with the built-in content (which holds icons) happens outside the cache.
 */
async function liveEntry(type: "service" | "course", slug: string): Promise<LiveEntry | null> {
  "use cache";
  cacheTag("cms-entries");
  cacheLife("minutes");
  return safeRead(`${type} ${slug}`, null, async () => {
    const r = await db().cmsEntry.findFirst({ where: { type, slug, status: "PUBLISHED" }, select: { slug: true, title: true, data: true } });
    return r ? { slug: r.slug, title: r.title, data: (r.data ?? {}) as Record<string, unknown> } : null;
  });
}

/** Published CMS entry slugs of a type (for the sitemap and CMS-only pages). */
export async function liveSlugs(type: "service" | "course"): Promise<string[]> {
  "use cache";
  cacheTag("cms-entries");
  cacheLife("minutes");
  return safeRead(`${type} slugs`, [], async () => (await db().cmsEntry.findMany({ where: { type, status: "PUBLISHED" }, select: { slug: true }, orderBy: { slug: "asc" }, take: 500 })).map((r) => r.slug));
}

/** A service page's content: the built-in page with its published CMS entry merged in, or a CMS-only service. */
export async function liveService(slug: string) {
  return liveCapability(capabilities.find((c) => c.slug === slug), await liveEntry("service", slug));
}

/** A course page's content. CMS-only courses live under /academy/programmes. */
export async function liveCourse(slug: string) {
  return liveProgramme(programmes.find((p) => p.slug === slug), await liveEntry("course", slug));
}

export const builtInServiceSlugs = new Set(capabilities.map((c) => c.slug));
// The AI Finishing School page is hand-built (not a programme template), so the CMS cannot take over its URL.
export const builtInCourseSlugs = new Set([...programmes.map((p) => p.slug), "ai-finishing-school"]);

export async function courseMetadata(slug: string): Promise<Metadata> {
  const p = await liveCourse(slug);
  return p ? pageMetadata({ title: p.metaTitle, description: p.metaDescription, path: p.path, absolute: true }) : {};
}

export async function serviceMetadata(slug: string): Promise<Metadata> {
  const c = await liveService(slug);
  return c ? pageMetadata({ title: c.metaTitle, description: c.metaDescription, path: c.href }) : {};
}
