import type { Metadata } from "next";
import { getCapability } from "@/lib/content/technologies";
import { pageMetadata } from "@/lib/seo";
import { CapabilityPage } from "@/components/templates/capability-page";

const c = getCapability("artificial-intelligence");

export const metadata: Metadata = pageMetadata({ title: c.metaTitle, description: c.metaDescription, path: c.href });

export default function Page() {
  return <CapabilityPage c={c} />;
}
