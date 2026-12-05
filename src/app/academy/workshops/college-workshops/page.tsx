import type { Metadata } from "next";
import { ProgrammePage, programmeMetadata } from "@/components/templates/programme-page";
import { getProgramme } from "@/lib/content/programmes";

const p = getProgramme("college-workshops");

export const metadata: Metadata = programmeMetadata(p);

export default function CollegeWorkshopsPage() {
  return <ProgrammePage p={p} />;
}
