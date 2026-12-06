import { notFound } from "next/navigation";
import { workshops, getWorkshop } from "@/lib/academy/content/workshops";
import { JsonLd, seoMetadata } from "@/lib/academy/seo";
import { absoluteUrl, site, whatsappLink } from "@/lib/academy/site";
import { PageHero } from "@/components/website/sections/page-hero";
import { Faq } from "@/components/sections/faq";
import { EnquiryPanel } from "@/components/website/sections/enquiry-panel";
import { WhatsAppLink } from "@/components/website/layout/whatsapp-button";


function List({ items }: { items: string[] }) { return <ul className="mt-4 space-y-2 text-muted">{items.map((i) => <li key={i} className="flex gap-3"><span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-royal" aria-hidden />{i}</li>)}</ul> }

export function generateStaticParams() {
  return workshops.map((w) => ({ slug: w.slug }));
}
export async function generateMetadata({ params }: PageProps<"/workshops/[slug]">) {
  const { slug } = await params;
  const w = getWorkshop(slug);
  return w ? seoMetadata({ title: w.metaTitle, description: w.metaDescription, path: `/workshops/${w.slug}` }) : {};
}

export default async function WorkshopPage({ params }: PageProps<"/workshops/[slug]">) {
  const { slug } = await params;
  const w = getWorkshop(slug);
  if (!w) notFound();
  const wa = whatsappLink(w.waMessage);
  return (
    <>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "Course", name: w.name, description: w.metaDescription, url: absoluteUrl(`/workshops/${w.slug}`), timeRequired: w.duration, provider: { "@type": "EducationalOrganization", "@id": absoluteUrl("/#organization"), name: site.name, url: site.url } }} />
      <PageHero crumbs={[{ name: "Workshops", path: "/workshops" }, { name: w.name, path: `/workshops/${w.slug}` }]} eyebrow={w.duration} title={w.h1} lead={w.lead}>
        {wa && <WhatsAppLink href={wa} source={`workshop_${w.slug}`}>WhatsApp enquiry</WhatsAppLink>}
      </PageHero>
      <div className="container-x grid gap-12 py-16 lg:grid-cols-2 lg:py-24">
        <section><h2 className="font-display text-2xl font-semibold">Who it is for</h2><List items={w.audience} /><h2 className="mt-10 font-display text-2xl font-semibold">What participants will be able to do</h2><List items={w.outcomes} /></section>
        <section>
          <h2 className="font-display text-2xl font-semibold">Agenda</h2>
          {w.agenda.map((d) => (<div key={d.day} className="mt-4 rounded-[var(--radius-lg)] border border-line p-6"><h3 className="font-semibold text-navy-900">{d.day}</h3><List items={d.items} /></div>))}
          <h2 className="mt-10 font-display text-2xl font-semibold">What you receive</h2><List items={w.deliverables} />
          <h2 className="mt-10 font-display text-2xl font-semibold">Requirements</h2><List items={w.requirements} />
        </section>
      </div>
      <Faq items={w.faqs} />
      <EnquiryPanel kind="workshop" title={`Enquire about the ${w.name}`} text="We reply with a proposed agenda, dates and fees in writing." source={`workshop_${w.slug}`} />
    </>
  );
}
