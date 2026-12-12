import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublicPage } from "@/lib/cms/pages";
import { cmsPageMetadata } from "@/lib/cms/page-metadata";
import { SectionsView } from "@/components/cms/section-view";

// Cache Components needs one param at build time; this placeholder never matches a page and 404s. CMS pages render on demand and are cached by tag.
export function generateStaticParams() {
  return [{ slug: ["__none__"] }];
}

const toSlug = (parts: string[]) => parts.map((p) => decodeURIComponent(p).toLowerCase()).join("/");

export async function generateMetadata({ params }: PageProps<"/[...slug]">): Promise<Metadata> {
  return cmsPageMetadata(toSlug((await params).slug));
}

export default async function CmsPage({ params }: PageProps<"/[...slug]">) {
  const slug = toSlug((await params).slug);
  const p = await getPublicPage(slug);
  if (!p) notFound();
  return <SectionsView sections={p.sections} path={`/${slug}`} title={p.title} />;
}
