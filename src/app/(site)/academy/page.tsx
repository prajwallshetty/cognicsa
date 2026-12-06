import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AcademyStudentCrowdHero } from "@/components/ui/academy-student-crowd-hero";
import { SectionHeading } from "@/components/sections/section-heading";
import { ProcessSteps } from "@/components/sections/process-steps";
import { Faq } from "@/components/sections/faq";
import { EnquirySection } from "@/components/sections/enquiry-section";
import { Reveal } from "@/components/motion/reveal";
import { SpotlightCard } from "@/components/motion/spotlight-card";
import { academyFaqs, testimonials, tracks } from "@/lib/content/academy";
import { JsonLd, ORG_ID, breadcrumbLd, locality, pageMetadata, webPageLd } from "@/lib/seo";
import { site } from "@/lib/site";
import { WhatsAppAside } from "@/components/whatsapp/whatsapp-cta";
import { withSeoOverrides } from "@/lib/seo/page-metadata";

const metadata: Metadata = pageMetadata({
  title: "Cognicsa Academy | AI Training, Software Courses & Finishing School",
  absolute: true,
  description:
    "Learn artificial intelligence, Python, machine learning and software development through practical technology training, workshops and industry-oriented finishing school programmes in Bengaluru.",
  path: "/academy",
});

const learning = [
  { step: "01", title: "Learn", description: "Structured lessons that build fundamentals properly, with concepts tied to real use." },
  { step: "02", title: "Build", description: "Every module ends in working code — applications, models and integrations you write yourself." },
  { step: "03", title: "Collaborate", description: "Team projects with Git, code review and agile practice, the way industry teams work." },
  { step: "04", title: "Present", description: "Document, demo and defend your work — and leave with a portfolio employers can review." },
];

const projectBriefs = [
  { tag: "Generative AI", title: "Document Q&A assistant", text: "A retrieval-augmented assistant that answers questions over a document set, with citations and an evaluation report." },
  { tag: "Full-stack", title: "Operations dashboard", text: "A role-based web application with authentication, a REST API, a relational database and deployment pipeline." },
  { tag: "Computer vision", title: "Visual inspection prototype", text: "An image classifier that flags defects, packaged behind an API with a simple review interface." },
  { tag: "Automation", title: "Workflow automation agent", text: "An AI-assisted workflow that triages incoming requests and routes them with a human approval step." },
];

export default function AcademyPage() {
  return (
    <>
      <JsonLd data={breadcrumbLd([{ name: "Home", path: "/" }, { name: "Academy", path: "/academy" }])} />
      <JsonLd data={webPageLd({ path: "/academy", name: "Cognicsa Academy", description: String(metadata.description) })} />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "EducationalOrganization",
          name: "Cognicsa Academy",
          url: `${site.url}/academy`,
          description: metadata.description,
          address: locality,
          parentOrganization: { "@id": ORG_ID },
        }}
      />
      <AcademyStudentCrowdHero />

      <section className="container-x py-24 lg:py-32">
        <SectionHeading
          eyebrow="Programmes"
          title="Learning That Goes Beyond the Classroom"
          description="Whether you are starting out, preparing for your first role or upskilling a team, there is a structured path for you."
        />
        <ul className="mt-14 grid gap-5 md:grid-cols-2">
          {tracks.map((t, i) => (
            <Reveal as="li" key={t.id} delay={(i % 2) * 0.08}>
              <SpotlightCard className="h-full rounded-[var(--radius-xl)]">
                <Link href={t.href} className="group flex h-full flex-col rounded-[var(--radius-xl)] border border-line p-8 transition-[border-color,box-shadow] duration-500 hover:border-royal/30 hover:shadow-lift lg:p-10">
                  <div className="flex items-center justify-between">
                    <span className="flex size-12 items-center justify-center rounded-[var(--radius-md)] bg-royal-soft text-royal transition-colors group-hover:bg-royal group-hover:text-white">
                      <t.icon className="size-6" strokeWidth={1.6} aria-hidden />
                    </span>
                    <span className="font-mono text-xs text-subtle">{t.format}</span>
                  </div>
                  <h3 className="mt-8 font-display text-2xl font-semibold">{t.id === "workshops" ? "Workshops & Bootcamps" : t.title}</h3>
                  <p className="mt-3 leading-relaxed text-muted">{t.summary}</p>
                  <ul className="mt-6 flex flex-wrap gap-2">
                    {t.topics.map((x) => (
                      <li key={x} className="rounded-full bg-mist px-3 py-1 text-xs text-ink">
                        {x}
                      </li>
                    ))}
                  </ul>
                  <span className="mt-auto inline-flex items-center gap-1.5 pt-8 text-sm font-semibold text-royal">
                    View details <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden />
                  </span>
                </Link>
              </SpotlightCard>
            </Reveal>
          ))}
        </ul>
      </section>

      <section className="relative overflow-hidden bg-navy-900 py-24 text-white lg:py-32">
        <div aria-hidden className="bg-grid-dark mask-radial absolute inset-0" />
        <div className="container-x relative">
          <SectionHeading tone="dark" eyebrow="How you learn" title="Learn it. Build it. Ship it." description="Every programme follows the same principle: skills become real when you use them to build something." />
          <div className="mt-16">
            <ProcessSteps steps={learning} />
          </div>
        </div>
      </section>

      <section className="container-x py-24 lg:py-32">
        <div className="grid items-center gap-14 lg:grid-cols-2">
          <div>
            <SectionHeading
              eyebrow="Flagship programme"
              title="AI Finishing School."
              description="A four-to-six-month industry-readiness programme that turns graduates into capable, confident technology professionals."
            />
            <Reveal delay={0.1}>
              <ul className="mt-8 grid gap-3 sm:grid-cols-2">
                {["Programming foundations", "Applied AI & generative AI", "Team-based industry projects", "Git & collaborative development", "Portfolio & technical assessments", "Interview & communication skills"].map((x) => (
                  <li key={x} className="flex items-center gap-3 text-ink">
                    <Check className="size-4 text-royal" aria-hidden /> {x}
                  </li>
                ))}
              </ul>
              <Button asChild className="mt-10">
                <Link href="/academy/programmes/ai-finishing-school">
                  View the programme <ArrowRight />
                </Link>
              </Button>
            </Reveal>
          </div>
          <Reveal delay={0.1}>
            <ol className="relative space-y-3 rounded-[var(--radius-xl)] border border-line bg-mist p-6 sm:p-8">
              {["Foundations", "Engineering practice", "Applied AI", "Industry projects", "Career readiness"].map((p, i) => (
                <li key={p} className="flex items-center gap-4 rounded-[var(--radius-md)] bg-white p-4 shadow-soft">
                  <span className="flex size-10 items-center justify-center rounded-full bg-navy-900 font-mono text-xs text-sky">{String(i + 1).padStart(2, "0")}</span>
                  <span className="font-display font-semibold text-navy-900">{p}</span>
                  <span aria-hidden className="ml-auto h-1.5 rounded-full bg-cobalt" style={{ width: `${(i + 1) * 12}%` }} />
                </li>
              ))}
            </ol>
          </Reveal>
        </div>
      </section>

      <section className="bg-mist py-24 lg:py-32">
        <div className="container-x">
          <SectionHeading
            eyebrow="Project showcase"
            title="The kind of work you will build."
            description="Representative project briefs from our curriculum. Completed learner projects will be showcased here, with permission, as cohorts graduate."
          />
          <ul className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {projectBriefs.map((p, i) => (
              <Reveal as="li" key={p.title} delay={i * 0.06} className="flex flex-col rounded-[var(--radius-lg)] border border-line bg-white p-7">
                <span className="w-fit rounded-full bg-sky-soft px-2.5 py-0.5 font-mono text-[0.6875rem] tracking-wide text-[#0369a1] uppercase">{p.tag}</span>
                <h3 className="mt-6 font-display text-lg font-semibold">{p.title}</h3>
                <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted">{p.text}</p>
                <span className="mt-auto pt-6 font-mono text-[0.6875rem] tracking-wide text-subtle uppercase">Sample brief</span>
              </Reveal>
            ))}
          </ul>
        </div>
      </section>

      {testimonials.length > 0 && (
        <section className="container-x py-24 lg:py-32">
          <SectionHeading eyebrow="Learners" title="In their words." />
          <ul className="mt-14 grid gap-5 lg:grid-cols-3">
            {testimonials.map((t) => (
              <li key={t.name} className="rounded-[var(--radius-lg)] border border-line p-8">
                <blockquote className="text-lg leading-relaxed text-ink">“{t.quote}”</blockquote>
                <p className="mt-6 font-semibold text-navy-900">{t.name}</p>
                <p className="text-sm text-muted">{t.programme}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="container-x py-24 lg:py-32">
        <div className="relative overflow-hidden rounded-[var(--radius-xl)] border border-line p-8 sm:p-12 lg:p-16">
          <div aria-hidden className="bg-grid mask-radial absolute inset-0" />
          <div className="relative grid items-end gap-10 lg:grid-cols-[1.4fr_1fr]">
            <SectionHeading
              eyebrow="Workshops & corporate training"
              title="Hands-on learning for colleges and teams."
              description="Two-day AI workshops, technical workshops for colleges, practical bootcamps and custom programmes for corporate teams."
            />
            <Reveal className="flex flex-wrap gap-3 lg:justify-end">
              <Button asChild>
                <Link href="/academy/workshops">
                  View workshops <ArrowRight />
                </Link>
              </Button>
            </Reveal>
          </div>
        </div>
      </section>

      <Faq items={academyFaqs} />

      <EnquirySection
        id="counselling"
        kind="academy"
        eyebrow="Counselling"
        title="Book a Counselling Session."
        description="Tell us about your background and goals. A programme advisor will help you choose the right path and share current schedules and fees."
        aside={<WhatsAppAside context="academy" label="Enquire About Courses" />}
      />
    </>
  );
}

// Applies SEO titles/descriptions approved in the admin panel (/admin/seo); unchanged when there are none.
export const generateMetadata = withSeoOverrides(metadata);
