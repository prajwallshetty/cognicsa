import type { Metadata } from "next";
import { ProgrammePage, programmeMetadata } from "@/components/templates/programme-page";
import { getProgramme } from "@/lib/content/programmes";

const p = getProgramme("two-day-ai-workshop");

export const metadata: Metadata = programmeMetadata(p);

export default function TwoDayAiWorkshopPage() {
  return <ProgrammePage p={p} />;
}
