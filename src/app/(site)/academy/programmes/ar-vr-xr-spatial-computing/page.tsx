import type { Metadata } from "next";
import { XrProgrammePage, xrMetadata } from "@/components/templates/xr/xr-programme-page";
import { xrContent } from "@/lib/content/xr-programme-data";
import { withSeoOverrides } from "@/lib/seo/page-metadata";

/** Flagship Academy programme. Content is edited in the CMS (Programmes → ar-vr-xr-spatial-computing). */
export default async function ArVrXrSpatialComputingPage() {
  return <XrProgrammePage c={await xrContent()} />;
}

// CMS metadata first, then any SEO title/description approved in the SEO Engine (/admin/seo).
export async function generateMetadata(): Promise<Metadata> {
  return withSeoOverrides(xrMetadata(await xrContent()))();
}
