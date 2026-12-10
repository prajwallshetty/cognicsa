import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProgrammePage } from "@/components/templates/programme-page";
import { courseMetadata, liveCourse } from "@/lib/cms/live";
import { getPublicPage } from "@/lib/cms/pages";
import { SectionsView } from "@/components/cms/section-view";
import { cmsPageMetadata } from "@/lib/cms/page-metadata";
import { withSeoOverrides } from "@/lib/seo/page-metadata";

// Courses added in the CMS (built-in programmes have their own routes, which take precedence). Cache Components
// needs one param at build time; this placeholder never matches and 404s. Pages render on demand, cached by tag.
export function generateStaticParams() {
  return [{ slug: "__none__" }];
}

const slugOf = async (params: Promise<{ slug: string }>) => decodeURIComponent((await params).slug).toLowerCase();

export async function generateMetadata({ params }: PageProps<"/academy/programmes/[slug]">): Promise<Metadata> {
  const slug = await slugOf(params);
  const p = await liveCourse(slug);
  // Built-in workshops live under /academy/workshops; their entries must not create a second URL here.
  if (p && p.path === `/academy/programmes/${slug}`) return withSeoOverrides(() => courseMetadata(slug))();
  return cmsPageMetadata(`academy/programmes/${slug}`);
}

export default async function CmsCoursePage({ params }: PageProps<"/academy/programmes/[slug]">) {
  const slug = await slugOf(params);
  const p = await liveCourse(slug);
  if (p && p.path === `/academy/programmes/${slug}`) return <ProgrammePage p={p} />;
  const page = await getPublicPage(`academy/programmes/${slug}`);
  if (!page) notFound();
  return <SectionsView sections={page.sections} path={`/academy/programmes/${slug}`} title={page.title} />;
}
