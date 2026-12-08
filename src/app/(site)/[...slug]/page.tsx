import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublicPage } from "@/lib/cms/pages";
import { SectionsView } from "@/components/cms/section-view";
import { site } from "@/lib/site";

// Cache Components needs one param at build time; this placeholder never matches a page and 404s. CMS pages render on demand and are cached by tag.
export function generateStaticParams() {
  return [{ slug: ["__none__"] }];
}

const toSlug = (parts: string[]) => parts.map((p) => decodeURIComponent(p).toLowerCase()).join("/");

export async function generateMetadata({ params }: PageProps<"/[...slug]">): Promise<Metadata> {
  const slug = toSlug((await params).slug);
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

export default async function CmsPage({ params }: PageProps<"/[...slug]">) {
  const slug = toSlug((await params).slug);
  const p = await getPublicPage(slug);
  if (!p) notFound();
  return <SectionsView sections={p.sections} path={`/${slug}`} title={p.title} />;
}
