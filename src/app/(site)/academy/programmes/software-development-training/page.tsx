import { ProgrammePage } from "@/components/templates/programme-page";
import { courseMetadata, liveCourse } from "@/lib/cms/live";
import { withSeoOverrides } from "@/lib/seo/page-metadata";

// Built-in content, with any published CMS course entry for this slug merged in field by field.
const slug = "software-development-training";

export default async function SoftwareDevelopmentTrainingPage() {
  return <ProgrammePage p={(await liveCourse(slug))!} />;
}

// Applies SEO titles/descriptions approved in the admin panel (/admin/seo); unchanged when there are none.
export const generateMetadata = withSeoOverrides(() => courseMetadata(slug));
