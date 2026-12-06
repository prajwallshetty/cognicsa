import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { workshops } from "@/lib/academy/content/workshops";
import { seoMetadata } from "@/lib/academy/seo";
import { PageHero } from "@/components/website/sections/page-hero";
import { EnquiryPanel } from "@/components/website/sections/enquiry-panel";

export async function generateMetadata() {
  return seoMetadata({
  title: "AI Workshops in Bengaluru for Students and Colleges",
  description: "Hands-on AI workshops from Cognicsa Academy in Bengaluru: a two-day AI workshop and customised college workshops on AI, Python and software development.",
  path: "/workshops",
});
}

export default function WorkshopsPage() {
  return (
    <>
      <PageHero crumbs={[{ name: "Workshops", path: "/workshops" }]} eyebrow="Workshops" title="Hands-On AI Workshops for Students and Colleges" lead="Short, practical sessions where participants build something real. Based in Bengaluru, available to colleges across India." />
      <section className="container-x grid gap-5 py-16 md:grid-cols-2 lg:py-24">
        {workshops.map((w) => (
          <Link key={w.slug} href={`/workshops/${w.slug}`} className="group rounded-[var(--radius-lg)] border border-line p-8 transition hover:border-royal/30 hover:shadow-lift">
            <span className="rounded-full bg-royal-soft px-3 py-1 font-mono text-[0.6875rem] tracking-wider text-royal uppercase">{w.duration}</span>
            <h2 className="mt-5 font-display text-2xl font-semibold">{w.name}</h2>
            <p className="mt-3 leading-relaxed text-muted">{w.lead}</p>
            <span className="mt-6 inline-flex items-center gap-2 font-semibold text-royal">View details <ArrowRight className="size-4" /></span>
          </Link>
        ))}
      </section>
      <EnquiryPanel id="enquire" kind="workshop" title="Plan a workshop" text="Tell us about your group and we will reply with a proposed agenda and fees in writing." source="workshops" />
    </>
  );
}
