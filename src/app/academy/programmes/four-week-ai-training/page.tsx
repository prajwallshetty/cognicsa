import type { Metadata } from "next";
import { ProgrammePage, programmeMetadata } from "@/components/templates/programme-page";
import { getProgramme } from "@/lib/content/programmes";

const p = getProgramme("four-week-ai-training");

export const metadata: Metadata = programmeMetadata(p);

export default function FourWeekAiTrainingPage() {
  return <ProgrammePage p={p} />;
}
