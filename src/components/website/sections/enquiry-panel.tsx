import { EnquiryForm } from "@/components/website/forms/enquiry-form";
import type { EnquiryKind } from "@/lib/academy/enquiry/schemas";

export function EnquiryPanel({ id, kind, title, text, defaults, source }: { id?: string; kind: EnquiryKind; title: string; text: string; defaults?: Record<string, string>; source: string }) {
  return (
    <section id={id} className="container-x scroll-mt-24 py-16 lg:py-24">
      <div className="grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <p className="eyebrow">Admissions</p>
          <h2 className="mt-4 font-display text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h2>
          <p className="mt-4 leading-relaxed text-muted">{text}</p>
        </div>
        <div className="rounded-[var(--radius-xl)] border border-line bg-white p-6 shadow-soft sm:p-9 lg:col-span-8">
          <EnquiryForm kind={kind} defaults={defaults} source={source} />
        </div>
      </div>
    </section>
  );
}
