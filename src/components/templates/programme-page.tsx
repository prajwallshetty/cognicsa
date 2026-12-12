import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, Check, Clock, GraduationCap, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHero } from "@/components/sections/page-hero";
import { SectionHeading } from "@/components/sections/section-heading";
import { Faq } from "@/components/sections/faq";
import { EnquirySection } from "@/components/sections/enquiry-section";
import { Reveal } from "@/components/motion/reveal";
import { WhatsAppAside, WhatsAppCta } from "@/components/whatsapp/whatsapp-cta";
import { programmes, type Programme } from "@/lib/content/programmes";
import { JsonLd, ORG_ID, absoluteUrl, pageMetadata } from "@/lib/seo";
import { site } from "@/lib/site";

const factIcons = [Clock, Users, GraduationCap];

export function programmeMetadata(p: Programme): Metadata {
  return pageMetadata({ title: p.metaTitle, description: p.metaDescription, path: p.path, absolute: true });
}

/** SEO landing page for one Academy programme: details, curriculum, outcomes, FAQs and enquiry. */
export function ProgrammePage({ p }: { p: Programme }) {
  const related = [
    { title: "AI Finishing School", path: "/academy/programmes/ai-finishing-school" },
    { title: "AR / VR / XR & Spatial Computing", path: "/academy/programmes/ar-vr-xr-spatial-computing" },
    ...programmes.map((x) => ({ title: x.metaTitle.split(" | ")[0].replace(/ in Bengaluru$/, ""), path: x.path })),
  ].filter((x) => x.path !== p.path);
  const defaults: Record<string, string> = p.enquiry.kind === "academy" ? { programme: p.enquiry.programme } : { enquiryType: p.enquiry.enquiryType };

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Course",
          name: p.metaTitle.split(" | ")[0],
          description: p.metaDescription,
          url: absoluteUrl(p.path),
          inLanguage: "en-IN",
          provider: { "@type": "EducationalOrganization", name: "Cognicsa Academy", url: `${site.url}/academy`, parentOrganization: { "@id": ORG_ID } },
          teaches: p.outcomes,
          hasCourseInstance: { "@type": "CourseInstance", courseMode: p.courseMode, ...(p.workload && { courseWorkload: p.workload }) },
        }}
      />
      <PageHero
        crumbs={[{ name: "Academy", path: "/academy" }, p.parent, { name: p.metaTitle.split(" | ")[0].replace(/ in Bengaluru$/, ""), path: p.path }]}
        eyebrow={p.eyebrow}
        title={p.title}
        highlight={p.highlight}
        intro={p.intro}
        actions={
          <>
            <Button asChild size="lg">
              <Link href="#enquire">
                {p.enquiryCta} <ArrowRight />
              </Link>
            </Button>
            <WhatsAppCta context={p.whatsapp.context} label={p.whatsapp.label} placement="hero" />
          </>
        }
        visual={
          <dl className="grid gap-3">
            {p.facts.map((f, i) => {
              const Icon = factIcons[i % factIcons.length];
              return (
                <div key={f.label} className="flex items-center gap-5 rounded-[var(--radius-lg)] border border-line bg-white p-5 shadow-soft">
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-royal-soft text-royal">
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <div>
                    <dt className="font-mono text-[0.6875rem] tracking-[0.12em] text-subtle uppercase">{f.label}</dt>
                    <dd className="mt-1 font-medium text-navy-900">{f.value}</dd>
                  </div>
                </div>
              );
            })}
          </dl>
        }
      />

      <section className="container-x py-24 lg:py-32">
        <div className="grid gap-14 lg:grid-cols-2">
          <SectionHeading eyebrow="Overview" title={p.overview.heading} description={p.overview.text} />
          {p.audience && (
            <Reveal delay={0.1} className="lg:pt-14">
              <h3 className="font-mono text-xs tracking-[0.12em] text-subtle uppercase">Who it is for</h3>
              <p className="mt-4 text-lg leading-relaxed text-ink">{p.audience}</p>
            </Reveal>
          )}
        </div>
      </section>

      {p.modules.length > 0 && <section id="curriculum" className="scroll-mt-24 bg-mist py-24 lg:py-32">
        <div className="container-x">
          <SectionHeading eyebrow="Course details" title={p.curriculumHeading} />
          <ol className="mt-14 grid gap-4 md:grid-cols-2">
            {p.modules.map((m, i) => (
              <Reveal as="li" key={m.title} delay={(i % 2) * 0.06} className="rounded-[var(--radius-lg)] border border-line bg-white p-7">
                <div className="flex items-baseline justify-between gap-4">
                  <span className="font-mono text-xs text-royal">{String(i + 1).padStart(2, "0")}</span>
                  {m.when && <span className="font-mono text-xs text-subtle">{m.when}</span>}
                </div>
                <h3 className="mt-4 font-display text-xl font-semibold">{m.title}</h3>
                <ul className="mt-5 grid gap-2.5">
                  {m.items.map((it) => (
                    <li key={it} className="flex items-start gap-2.5 text-ink">
                      <Check className="mt-1 size-4 shrink-0 text-royal" aria-hidden /> {it}
                    </li>
                  ))}
                </ul>
              </Reveal>
            ))}
          </ol>
          <p className="mt-8 text-sm text-muted">Timings are indicative and may vary by batch and learning mode. Fees and dates are shared during counselling.</p>
        </div>
      </section>}

      {p.outcomes.length > 0 && <section className="container-x py-24 lg:py-32">
        <div className="grid gap-14 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <SectionHeading eyebrow="Learning outcomes" title="What you will be able to do." />
          </div>
          <ul className="divide-y divide-line border-y border-line lg:col-span-7">
            {p.outcomes.map((o, i) => (
              <Reveal as="li" key={o} delay={i * 0.05} className="flex items-baseline gap-6 py-6">
                <span className="font-mono text-xs text-royal">{String(i + 1).padStart(2, "0")}</span>
                <span className="text-lg text-ink">{o}</span>
              </Reveal>
            ))}
          </ul>
        </div>
      </section>}

      {p.faqs.length > 0 && (
        <div className="bg-mist">
          <Faq items={p.faqs} />
        </div>
      )}

      <nav aria-label="Other programmes" className="container-x py-16">
        <h2 className="font-mono text-xs tracking-[0.12em] text-subtle uppercase">Other programmes</h2>
        <ul className="mt-5 flex flex-wrap gap-2.5">
          {related.map((r) => (
            <li key={r.path}>
              <Link href={r.path} className="inline-flex items-center gap-1.5 rounded-full border border-line px-4 py-2 text-sm font-medium text-navy-900 transition-colors hover:border-royal/40 hover:text-royal">
                {r.title} <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <EnquirySection
        id="enquire"
        kind={p.enquiry.kind}
        eyebrow="Enquire"
        title="Start with a conversation."
        description="Share a few details and the Academy team will get back to you with the syllabus, upcoming dates and fees."
        defaults={defaults}
        aside={<WhatsAppAside context={p.whatsapp.context} label={p.whatsapp.label} />}
      />
    </>
  );
}
