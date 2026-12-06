import type { Metadata } from "next";
import { ProgrammePage, programmeMetadata } from "@/components/templates/programme-page";
import { getProgramme } from "@/lib/content/programmes";
import { withSeoOverrides } from "@/lib/seo/page-metadata";

const p = getProgramme("two-day-ai-workshop");

const metadata: Metadata = programmeMetadata(p);

export default function TwoDayAiWorkshopPage() {
  return <ProgrammePage p={p} />;
}

// Applies SEO titles/descriptions approved in the admin panel (/admin/seo); unchanged when there are none.
export const generateMetadata = withSeoOverrides(metadata);
