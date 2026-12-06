import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHero } from "@/components/sections/page-hero";
import { SectionHeading } from "@/components/sections/section-heading";
import { ProcessSteps } from "@/components/sections/process-steps";
import { ProductShowcase } from "@/components/sections/product-showcase";
import { EnquirySection } from "@/components/sections/enquiry-section";
import { Reveal } from "@/components/motion/reveal";
import { InnovationsArt } from "@/components/visuals/division-art";
import { innovationAreas, innovationProcess } from "@/lib/content/innovations";
import { pageMetadata } from "@/lib/seo";
import { WhatsAppAside } from "@/components/whatsapp/whatsapp-cta";
import { withSeoOverrides } from "@/lib/seo/page-metadata";

const metadata: Metadata = pageMetadata({
  title: "Cognicsa Innovations | AI Products, Research & Technology Development",
  absolute: true,
  description:
    "Discover Cognicsa Innovations, focused on intelligent products, applied AI research, SaaS development, connected systems and emerging technology solutions.",
  path: "/innovations",
});

const principles = [
  { title: "Problem first", text: "Every product starts with a real, observed problem — not a technology looking for a use." },
  { title: "Evidence over enthusiasm", text: "Prototypes are tested with users and measured honestly before we invest further." },
  { title: "Engineered to last", text: "When something works, we rebuild it properly: secure, maintainable and supportable." },
];

export default function InnovationsPage() {
  return (
    <>
      <PageHero
        crumbs={[{ name: "Innovations", path: "/innovations" }]}
        eyebrow="Cognicsa Innovations"
        title="Turning ideas into technology products."
        highlight={["technology"]}
        intro="Our innovation division researches, prototypes and builds products of our own — across software platforms, applied AI and intelligent connected systems."
        actions={
          <>
            <Button asChild size="lg">
              <Link href="#areas">
                Explore Innovations <ArrowRight />
              </Link>
            </Button>
            <Button asChild size="lg" variant="secondary">
              <Link href="#partner">Partner With Us</Link>
            </Button>
          </>
        }
        visual={
          <div className="overflow-hidden rounded-[var(--radius-xl)] bg-cobalt shadow-lift">
            <InnovationsArt className="w-full" />
          </div>
        }
      />

      <section id="areas" className="scroll-mt-24 container-x py-24 lg:py-32">
        <SectionHeading eyebrow="Focus areas" title="Where we invest our curiosity." />
        <div className="mt-14 space-y-5">
          {innovationAreas.map((a, i) => (
            <Reveal key={a.id} delay={0.04}>
              <article id={a.id} className="scroll-mt-28 grid gap-8 rounded-[var(--radius-xl)] border border-line p-8 transition-shadow hover:shadow-soft sm:p-10 lg:grid-cols-12">
                <div className="lg:col-span-5">
                  <div className="flex items-center gap-4">
                    <span className="flex size-12 items-center justify-center rounded-[var(--radius-md)] bg-royal-soft text-royal">
                      <a.icon className="size-6" strokeWidth={1.6} aria-hidden />
                    </span>
                    <span className="font-mono text-xs text-subtle">{String(i + 1).padStart(2, "0")}</span>
                  </div>
                  <h3 className="mt-6 font-display text-2xl font-semibold sm:text-3xl">{a.title}</h3>
                  <p className="mt-3 leading-relaxed text-muted">{a.summary}</p>
                </div>
                <ul className="grid content-start gap-3 sm:grid-cols-2 lg:col-span-6 lg:col-start-7">
                  {a.items.map((it) => (
                    <li key={it} className="rounded-[var(--radius-md)] bg-mist px-4 py-3.5 text-ink">
                      {it}
                    </li>
                  ))}
                </ul>
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="relative overflow-hidden bg-navy-900 py-24 text-white lg:py-32">
        <div aria-hidden className="bg-grid-dark mask-radial absolute inset-0" />
        <div className="container-x relative">
          <SectionHeading tone="dark" eyebrow="Innovation process" title="Innovation Is Built, Not Imagined." description="A staged process that turns ideas into products while keeping risk visible at every step." />
          <div className="mt-16">
            <ProcessSteps steps={innovationProcess} />
          </div>
        </div>
      </section>

      <section className="bg-mist py-24 lg:py-32">
        <div className="container-x">
          <SectionHeading eyebrow="Products" title="Product showcase." description="Our products are listed here with their current stage, so you always know what is available and what is still in development." />
          <div className="mt-14">
            <ProductShowcase />
          </div>
        </div>
      </section>

      <section className="container-x py-24 lg:py-32">
        <SectionHeading eyebrow="Principles" title="How we decide what to build." />
        <ul className="mt-14 grid gap-5 md:grid-cols-3">
          {principles.map((p, i) => (
            <Reveal as="li" key={p.title} delay={i * 0.08} className="border-t-2 border-navy-900 pt-7">
              <h3 className="font-display text-xl font-semibold">{p.title}</h3>
              <p className="mt-3 leading-relaxed text-muted">{p.text}</p>
            </Reveal>
          ))}
        </ul>
      </section>

      <EnquirySection
        id="partner"
        kind="partnership"
        eyebrow="Partner With Us"
        title="Build the next thing together."
        description="We collaborate with companies, institutions and founders on product engineering, research and technology partnerships. Tell us what you have in mind."
        aside={<WhatsAppAside context="innovations" label="Discuss a Partnership" />}
      />
    </>
  );
}

// Applies SEO titles/descriptions approved in the admin panel (/admin/seo); unchanged when there are none.
export const generateMetadata = withSeoOverrides(metadata);
