import type { Metadata } from "next";
import { getCapability } from "@/lib/content/technologies";
import { pageMetadata } from "@/lib/seo";
import { CapabilityPage } from "@/components/templates/capability-page";
import { withSeoOverrides } from "@/lib/seo/page-metadata";

const c = getCapability("artificial-intelligence");

const metadata: Metadata = pageMetadata({ title: c.metaTitle, description: c.metaDescription, path: c.href });

export default function Page() {
  return <CapabilityPage c={c} />;
}

// Applies SEO titles/descriptions approved in the admin panel (/admin/seo); unchanged when there are none.
export const generateMetadata = withSeoOverrides(metadata);
