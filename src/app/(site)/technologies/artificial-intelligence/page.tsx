import { CapabilityPage } from "@/components/templates/capability-page";
import { liveService, serviceMetadata } from "@/lib/cms/live";
import { withSeoOverrides } from "@/lib/seo/page-metadata";

// Built-in content, with any published CMS service entry for this slug merged in field by field.
const slug = "artificial-intelligence";

export default async function Page() {
  return <CapabilityPage c={(await liveService(slug))!} />;
}

// Applies SEO titles/descriptions approved in the admin panel (/admin/seo); unchanged when there are none.
export const generateMetadata = withSeoOverrides(() => serviceMetadata(slug));
