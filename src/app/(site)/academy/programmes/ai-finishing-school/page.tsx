import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, Check, Clock, GraduationCap, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHero } from "@/components/sections/page-hero";
import { SectionHeading } from "@/components/sections/section-heading";
import { Faq } from "@/components/sections/faq";
import { EnquirySection } from "@/components/sections/enquiry-section";
import { Reveal } from "@/components/motion/reveal";
import { finishingSchool } from "@/lib/content/academy";
import { JsonLd, ORG_ID, pageMetadata } from "@/lib/seo";
import { WhatsAppAside } from "@/components/whatsapp/whatsapp-cta";
import { site } from "@/lib/site";
import { withSeoOverrides } from "@/lib/seo/page-metadata";

const path = "/academy/programmes/ai-finishing-school";

const metadata: Metadata = pageMetadata({
  title: "AI Finishing School in Bengaluru | Cognicsa Academy",
  absolute: true,
  description:
    "An industry-readiness AI finishing school in Bengaluru: four to six months of programming foundations, applied and generative AI, team projects, Git, portfolio development and interview preparation.",
  path,
});

const faqs = [
  { q: "Do I need prior programming experience?", a: "No. The programme starts with programming foundations. Some exposure to programming helps, and counselling will help you judge readiness." },
  { q: "Why four to six months?", a: "The core curriculum runs four months. Learners who take on an extended industry project or need more practice time continue for up to six months." },
  { q: "Is there an internship?", a: "Internship or supervised industry project opportunities are offered where available. They depend on partner availability and learner performance and are not guaranteed." },
  { q: "Is placement guaranteed?", a: "No. We provide intensive career preparation — portfolio reviews, technical assessments, mock interviews and communication coaching — so you are ready to compete for roles." },
  { q: "How are learners assessed?", a: "Through project deliverables, code reviews, periodic technical assessments and a final capstone presentation." },
];

const facts = [
  { icon: Clock, label: "Duration", value: finishingSchool.duration },
  { icon: Users, label: "Format", value: finishingSchool.format },
  { icon: GraduationCap, label: "Outcome", value: "Portfolio of real, documented projects" },
];

export default function FinishingSchoolPage() {
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Course",
          name: "AI Finishing School",
          description: metadata.description,
          url: new URL(path, site.url).toString(),
          inLanguage: "en-IN",
          provider: { "@type": "EducationalOrganization", name: "Cognicsa Academy", url: `${site.url}/academy`, parentOrganization: { "@id": ORG_ID } },
          teaches: finishingSchool.outcomes,
          hasCourseInstance: { "@type": "CourseInstance", courseMode: ["Onsite", "Blended"] },
        }}
      />
      <PageHero
        crumbs={[
          { name: "Academy", path: "/academy" },
          { name: "Programmes", path: "/academy/programmes" },
          { name: "AI Finishing School", path },
        ]}
        eyebrow="Flagship programme"
        title="AI Finishing School."
        highlight={["School."]}
        intro="A structured, four-to-six-month industry-readiness programme that combines programming, applied AI, real team projects and career preparation."
        actions={
          <>
            <Button asChild size="lg">
              <Link href="#apply">
                Book a Counselling Session <ArrowRight />
              </Link>
            </Button>
            <Button asChild size="lg" variant="secondary">
              <Link href="#curriculum">View curriculum</Link>
            </Button>
          </>
        }
        visual={
          <dl className="grid gap-3">
            {facts.map((f) => (
              <div key={f.label} className="flex items-center gap-5 rounded-[var(--radius-lg)] border border-line bg-white p-5 shadow-soft">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-royal-soft text-royal">
                  <f.icon className="size-5" aria-hidden />
                </span>
                <div>
                  <dt className="font-mono text-[0.6875rem] tracking-[0.12em] text-subtle uppercase">{f.label}</dt>
                  <dd className="mt-1 font-medium text-navy-900">{f.value}</dd>
                </div>
              </div>
            ))}
          </dl>
        }
      />

      <section className="container-x py-24 lg:py-32">
        <div className="grid gap-14 lg:grid-cols-2">
          <SectionHeading
            eyebrow="Why a finishing school"
            title="Bridging the gap between a degree and a first role."
            description="Graduates often know the theory but lack practice in how professional technology work is done. This programme focuses on exactly that: building, collaborating and communicating like an engineer."
          />
          <Reveal delay={0.1} className="lg:pt-14">
            <h3 className="font-mono text-xs tracking-[0.12em] text-subtle uppercase">Who it is for</h3>
            <p className="mt-4 text-lg leading-relaxed text-ink">{finishingSchool.eligibility}</p>
          </Reveal>
        </div>
      </section>

      <section id="curriculum" className="scroll-mt-24 relative overflow-hidden bg-navy-900 py-24 text-white lg:py-32">
        <div aria-hidden className="bg-grid-dark mask-radial absolute inset-0" />
        <div className="container-x relative">
          <SectionHeading tone="dark" eyebrow="Curriculum" title="Five phases. One complete journey." />
          <ol className="relative mt-16 space-y-4 before:absolute before:top-2 before:bottom-2 before:left-[1.375rem] before:w-px before:bg-white/20 lg:before:hidden">
            {finishingSchool.phases.map((p, i) => (
              <Reveal as="li" key={p.phase} delay={i * 0.06} className="relative grid gap-6 rounded-[var(--radius-lg)] border border-white/10 bg-white/[0.03] p-6 pl-16 sm:p-8 sm:pl-20 lg:grid-cols-12 lg:pl-8">
                <span className="absolute top-6 left-0 flex size-11 items-center justify-center rounded-full border border-sky/40 bg-navy-900 font-mono text-sm text-sky sm:top-8 lg:static lg:col-span-1">
                  {p.phase}
                </span>
                <div className="lg:col-span-4">
                  <p className="font-mono text-xs text-white/40">{p.weeks}</p>
                  <h3 className="mt-2 font-display text-2xl font-semibold text-white">{p.title}</h3>
                </div>
                <ul className="grid gap-2.5 sm:grid-cols-2 lg:col-span-7">
                  {p.items.map((it) => (
                    <li key={it} className="flex items-start gap-2.5 text-white/70">
                      <Check className="mt-1 size-4 shrink-0 text-sky" aria-hidden /> {it}
                    </li>
                  ))}
                </ul>
              </Reveal>
            ))}
          </ol>
          <p className="mt-8 text-sm text-white/45">Phase timings are indicative and may vary by batch and learning mode.</p>
        </div>
      </section>

      <section className="container-x py-24 lg:py-32">
        <div className="grid gap-14 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <SectionHeading eyebrow="Outcomes" title="What you leave with." />
          </div>
          <ul className="divide-y divide-line border-y border-line lg:col-span-7">
            {finishingSchool.outcomes.map((o, i) => (
              <Reveal as="li" key={o} delay={i * 0.05} className="flex items-baseline gap-6 py-6">
                <span className="font-mono text-xs text-royal">{String(i + 1).padStart(2, "0")}</span>
                <span className="text-lg text-ink">{o}</span>
              </Reveal>
            ))}
          </ul>
        </div>
      </section>

      <div className="bg-mist">
        <Faq items={faqs} />
      </div>

      <EnquirySection
        id="apply"
        kind="academy"
        eyebrow="Admissions"
        title="Start with a conversation."
        description="Share your background and we will arrange a counselling session to discuss fit, upcoming batches and fees."
        defaults={{ programme: "AI Finishing School" }}
        aside={<WhatsAppAside context="finishing-school" label="Enquire About Admissions" />}
      />
    </>
  );
}

// Applies SEO titles/descriptions approved in the admin panel (/admin/seo); unchanged when there are none.
export const generateMetadata = withSeoOverrides(metadata);
