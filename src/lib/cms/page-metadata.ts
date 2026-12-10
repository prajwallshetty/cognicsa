import "server-only";
import type { Metadata } from "next";
import { getPublicPage } from "./pages";
import { site } from "@/lib/site";

/** Metadata for a published CMS page at `slug` (no leading slash); a not-found, non-indexed title when there is none. */
export async function cmsPageMetadata(slug: string): Promise<Metadata> {
  const p = await getPublicPage(slug);
  if (!p) return { title: "Page not found", robots: { index: false, follow: false } };
  const title = p.metaTitle || `${p.title} | ${site.name}`;
  return {
    title: { absolute: title },
    description: p.description ?? undefined,
    alternates: { canonical: `/${slug}` },
    robots: p.visibility === "UNLISTED" ? { index: false, follow: true } : undefined,
    openGraph: { type: "website", url: `/${slug}`, title, description: p.description ?? undefined, images: p.ogImage ? [p.ogImage] : undefined },
  };
}
