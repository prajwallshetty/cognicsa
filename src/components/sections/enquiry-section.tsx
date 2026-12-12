import { EnquiryForm } from "@/components/forms/enquiry-form";
import type { EnquiryKind } from "@/lib/enquiry/schemas";
import { SectionHeading } from "./section-heading";

/** Two-column section pairing a heading with an enquiry form. */
export function EnquirySection({
  id,
  kind,
  eyebrow,
  title,
  description,
  aside,
  defaults,
  pageContext,
}: {
  id?: string;
  kind: EnquiryKind;
  eyebrow: string;
  title: string;
  description: string;
  aside?: React.ReactNode;
  defaults?: Record<string, string>;
  pageContext?: string;
}) {
  return (
    <section id={id} className="scroll-mt-24 bg-mist py-24 lg:py-32">
      <div className="container-x grid gap-14 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <SectionHeading eyebrow={eyebrow} title={title} description={description} />
          {aside}
        </div>
        <div className="relative rounded-[var(--radius-xl)] border border-line bg-white p-6 shadow-soft sm:p-10 lg:col-span-7">
          <EnquiryForm kind={kind} defaults={defaults} pageContext={pageContext} />
        </div>
      </div>
    </section>
  );
}
