import type { Metadata } from "next";
import { ProgrammePage, programmeMetadata } from "@/components/templates/programme-page";
import { getProgramme } from "@/lib/content/programmes";

const p = getProgramme("software-development-training");

export const metadata: Metadata = programmeMetadata(p);

export default function SoftwareDevelopmentTrainingPage() {
  return <ProgrammePage p={p} />;
}
