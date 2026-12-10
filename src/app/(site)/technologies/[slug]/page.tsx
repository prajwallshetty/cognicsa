import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CapabilityPage } from "@/components/templates/capability-page";
import { liveService, serviceMetadata } from "@/lib/cms/live";
import { getPublicPage } from "@/lib/cms/pages";
import { SectionsView } from "@/components/cms/section-view";
import { cmsPageMetadata } from "@/lib/cms/page-metadata";
import { withSeoOverrides } from "@/lib/seo/page-metadata";

// Services added in the CMS (the built-in services have their own routes, which take precedence). Cache Components
// needs one param at build time; this placeholder never matches and 404s. Pages render on demand, cached by tag.
export function generateStaticParams() {
  return [{ slug: "__none__" }];
}

const slugOf = async (params: Promise<{ slug: string }>) => decodeURIComponent((await params).slug).toLowerCase();

export async function generateMetadata({ params }: PageProps<"/technologies/[slug]">): Promise<Metadata> {
  const slug = await slugOf(params);
  if (await liveService(slug)) return withSeoOverrides(() => serviceMetadata(slug))();
  return cmsPageMetadata(`technologies/${slug}`);
}

export default async function CmsServicePage({ params }: PageProps<"/technologies/[slug]">) {
  const slug = await slugOf(params);
  const c = await liveService(slug);
  if (c) return <CapabilityPage c={c} />;
  // A CMS page created under /technologies/ keeps working.
  const p = await getPublicPage(`technologies/${slug}`);
  if (!p) notFound();
  return <SectionsView sections={p.sections} path={`/technologies/${slug}`} title={p.title} />;
}
