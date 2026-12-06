import { ClipboardList, MessageSquareText, PhoneCall, UserCheck } from "lucide-react";
import { courses } from "@/lib/academy/content/courses";
import { homeFaqs } from "@/lib/academy/content/faqs";
import { seoMetadata } from "@/lib/academy/seo";
import { whatsappLink } from "@/lib/academy/site";
import { PageHero } from "@/components/website/sections/page-hero";
import { EnquiryPanel } from "@/components/website/sections/enquiry-panel";
import { Faq } from "@/components/sections/faq";
import { WhatsAppLink } from "@/components/website/layout/whatsapp-button";

export async function generateMetadata() {
  return seoMetadata({
  title: "Admissions — Apply to AI & Software Courses in Bengaluru",
  description: "Apply to Cognicsa Academy: submit an admission enquiry or request a counselling call for AI, ML, Python and software courses in Bengaluru.",
  path: "/admissions",
});
}

export default function AdmissionsPage() {
  const wa = whatsappLink("Hi Cognicsa Academy, I'd like to apply for a course. Please guide me on the admission process.");
  const steps = [
    { icon: ClipboardList, t: "Enquire", d: "Submit the admission form or message us on WhatsApp." },
    { icon: PhoneCall, t: "Counselling", d: "A counsellor calls to understand your background and goals." },
    { icon: UserCheck, t: "Eligibility", d: "We confirm the right programme and batch for you." },
    { icon: MessageSquareText, t: "Fees in writing", d: "You receive current fees and batch dates in writing before any commitment." },
  ];
  return (
    <>
      <PageHero crumbs={[{ name: "Admissions", path: "/admissions" }]} eyebrow="Admissions" title="Apply to Cognicsa Academy" lead="Four simple steps. No payment is taken on this website — you will always receive details in writing first.">
        {wa && <WhatsAppLink href={wa} source="admissions_hero">Chat on WhatsApp</WhatsAppLink>}
      </PageHero>
      <section className="container-x py-14 lg:py-20">
        <ol className="grid gap-5 md:grid-cols-4">
          {steps.map((s, i) => (<li key={s.t} className="rounded-[var(--radius-lg)] border border-line p-6"><s.icon className="size-6 text-royal" aria-hidden /><h2 className="mt-4 font-display text-lg font-semibold">{i + 1}. {s.t}</h2><p className="mt-2 text-sm text-muted">{s.d}</p></li>))}
        </ol>
      </section>
      <EnquiryPanel id="apply" kind="admissions" title="Admission enquiry" text="Share your details and the course you are interested in. We will contact you using the phone number or email you provide." source="admissions" />
      <EnquiryPanel id="counselling" kind="counselling" title="Prefer a quick call?" text="Just leave your name, number and the course. We will call back to answer your questions." source="admissions_counselling" />
      <section className="container-x pb-8"><h2 className="font-display text-2xl font-semibold">Course eligibility at a glance</h2>
        <ul className="mt-6 grid gap-3 md:grid-cols-2">{courses.map((c) => (<li key={c.slug} className="rounded-[var(--radius-md)] border border-line p-4 text-sm"><strong className="text-navy-900">{c.name}</strong> <span className="text-muted">— {c.eligibility}</span></li>))}</ul></section>
      <Faq items={homeFaqs.slice(0, 5)} />
    </>
  );
}
