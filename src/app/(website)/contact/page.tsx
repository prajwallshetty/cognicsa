import { Clock, ExternalLink, Mail, MapPin, Phone } from "lucide-react";
import { JsonLd, seoMetadata } from "@/lib/academy/seo";
import { site, whatsappLink } from "@/lib/academy/site";
import { PageHero } from "@/components/website/sections/page-hero";
import { EnquiryPanel } from "@/components/website/sections/enquiry-panel";
import { WhatsAppLink } from "@/components/website/layout/whatsapp-button";

export async function generateMetadata() {
  return seoMetadata({
  title: "Contact Cognicsa Academy — AI Courses in Bengaluru",
  description: "Contact Cognicsa Academy in Bengaluru for course counselling, admissions and workshop enquiries. Email, WhatsApp and enquiry form.",
  path: "/contact",
});
}

export default function ContactPage() {
  const c = site.contact;
  const wa = whatsappLink("Hi Cognicsa Academy, I have a question about your courses.");
  return (
    <>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "ContactPage", name: "Contact Cognicsa Academy", url: `${site.url}/contact` }} />
      <PageHero crumbs={[{ name: "Contact", path: "/contact" }]} eyebrow="Contact & location" title={`Contact Cognicsa Academy, ${site.city}`} lead="Questions about a course, a batch or a workshop? Reach us any of these ways." />
      <section className="container-x grid gap-10 py-16 lg:grid-cols-12 lg:py-24">
        <ul className="space-y-5 lg:col-span-5">
          <li className="flex gap-4"><Mail className="mt-1 size-5 text-royal" aria-hidden /><div><p className="font-semibold">Email</p><a href={`mailto:${c.email}`} className="text-muted hover:text-royal">{c.email}</a></div></li>
          {c.phone && <li className="flex gap-4"><Phone className="mt-1 size-5 text-royal" aria-hidden /><div><p className="font-semibold">Phone</p><a href={`tel:${c.phone.replace(/\s/g, "")}`} className="text-muted hover:text-royal">{c.phone}</a></div></li>}
          {wa && <li><WhatsAppLink href={wa} source="contact_page">Chat on WhatsApp</WhatsAppLink></li>}
          <li className="flex gap-4"><MapPin className="mt-1 size-5 text-royal" aria-hidden /><div><p className="font-semibold">Location</p>
            {c.address ? <address className="text-muted not-italic">{c.address.street}, {c.address.locality}, {site.city} {c.address.postalCode}, {site.region}</address> : <p className="text-muted">Based in {site.city}, {site.region}. Contact us for the address of your batch&apos;s venue.</p>}</div></li>
          {c.hours && <li className="flex gap-4"><Clock className="mt-1 size-5 text-royal" aria-hidden /><div><p className="font-semibold">Hours</p><p className="text-muted">{c.hours}</p></div></li>}
          {c.googleBusinessProfileUrl && <li><a href={c.googleBusinessProfileUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 font-semibold text-royal hover:text-cobalt">View on Google Maps <ExternalLink className="size-4" aria-hidden /></a></li>}
          {c.googleReviewUrl && <li><a href={c.googleReviewUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 font-semibold text-royal hover:text-cobalt">Write a Google review <ExternalLink className="size-4" aria-hidden /></a></li>}
        </ul>
        <div className="lg:col-span-7">
          {c.mapEmbedUrl ? (
            <iframe title={`Map of Cognicsa Academy, ${site.city}`} src={c.mapEmbedUrl} loading="lazy" referrerPolicy="no-referrer-when-downgrade" className="h-80 w-full rounded-[var(--radius-lg)] border border-line" />
          ) : (
            <div className="rounded-[var(--radius-lg)] border border-line bg-mist p-8 text-sm leading-relaxed text-muted">The map will appear here once the Academy&apos;s verified location and Google Business Profile are connected.</div>
          )}
        </div>
      </section>
      <EnquiryPanel id="enquire" kind="counselling" title="Request a call back" text="Leave your number and we will call you. For full admission details use the admissions form." source="contact" />
    </>
  );
}
