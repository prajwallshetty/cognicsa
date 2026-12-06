import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHero } from "@/components/sections/page-hero";
import { SectionHeading } from "@/components/sections/section-heading";
import { CapabilityGrid } from "@/components/sections/capability-grid";
import { ProcessSteps } from "@/components/sections/process-steps";
import { CtaBand } from "@/components/sections/cta-band";
import { Reveal } from "@/components/motion/reveal";
import { TechnologiesArt } from "@/components/visuals/division-art";
import { capabilities, homeCapabilities } from "@/lib/content/technologies";
import { pageMetadata } from "@/lib/seo";
import { withSeoOverrides } from "@/lib/seo/page-metadata";

const metadata: Metadata = pageMetadata({
  title: "Cognicsa Technologies | AI, Software & Engineering Solutions",
  absolute: true,
  description:
    "Explore Cognicsa Technologies for AI development, custom software engineering, enterprise applications, embedded systems, IoT and industrial automation solutions.",
  path: "/technologies",
});

const models = [
  { title: "Project delivery", text: "A defined scope, architecture and plan, delivered by a dedicated team with regular demos." },
  { title: "Dedicated engineering team", text: "An extended team that works inside your roadmap, rituals and tools." },
  { title: "Assessment & consulting", text: "Independent technical reviews, feasibility studies and architecture roadmaps." },
  { title: "Long-term support", text: "Maintenance, monitoring and continuous improvement after go-live." },
];

const sectors = ["Manufacturing", "Energy & utilities", "Logistics", "Healthcare", "Education", "Retail & commerce", "Real estate & facilities", "Professional services"];

const steps = [
  { step: "01", title: "Understand", description: "Workshops and technical discovery to define the problem, constraints and success measures." },
  { step: "02", title: "Engineer", description: "Architecture, technology selection and a delivery plan you can review before build begins." },
  { step: "03", title: "Build", description: "Iterative development, integration and validation, with working software at every milestone." },
  { step: "04", title: "Evolve", description: "Monitoring, optimisation and support as usage grows and requirements change." },
];

export default function TechnologiesPage() {
  return (
    <>
      <PageHero
        crumbs={[{ name: "Technologies", path: "/technologies" }]}
        eyebrow="Cognicsa Technologies"
        title="Engineering intelligent solutions for real-world challenges."
        highlight={["intelligent"]}
        intro="Software, artificial intelligence, embedded systems and automation — engineered together for organisations that need technology to work reliably, at scale."
        actions={
          <>
            <Button asChild size="lg">
              <Link href="/contact?type=technologies">
                Discuss Your Project <ArrowRight />
              </Link>
            </Button>
            <Button asChild size="lg" variant="secondary">
              <Link href="#capabilities">Explore Our Capabilities</Link>
            </Button>
          </>
        }
        visual={
          <div className="overflow-hidden rounded-[var(--radius-xl)] bg-navy-900 shadow-lift">
            <TechnologiesArt className="w-full" />
          </div>
        }
      />

      <section id="capabilities" className="container-x py-24 lg:py-32">
        <SectionHeading
          eyebrow="Capabilities"
          title="Five disciplines. One engineering team."
          description="Most meaningful problems cross boundaries — between software and hardware, data and operations. Our capabilities are designed to work together."
        />
        <div className="mt-14">
          <CapabilityGrid items={homeCapabilities} />
        </div>
      </section>

      <section className="bg-mist py-24 lg:py-32">
        <div className="container-x">
          <SectionHeading eyebrow="In detail" title="Inside each capability." />
          <div className="mt-14 divide-y divide-line border-y border-line">
            {capabilities.map((c, i) => (
              <Reveal key={c.slug} delay={0.04 * i}>
                <Link href={c.href} className="group grid items-start gap-6 py-10 lg:grid-cols-12 lg:gap-10">
                  <div className="flex items-center gap-5 lg:col-span-4">
                    <span className="font-mono text-xs text-subtle">{String(i + 1).padStart(2, "0")}</span>
                    <h3 className="font-display text-2xl font-semibold transition-colors group-hover:text-royal">{c.title}</h3>
                  </div>
                  <p className="leading-relaxed text-muted lg:col-span-4">{c.short}</p>
                  <ul className="flex flex-wrap gap-2 lg:col-span-3">
                    {c.offerings.slice(0, 4).map((o) => (
                      <li key={o.title} className="rounded-full border border-line bg-white px-3 py-1 text-xs text-ink">
                        {o.title}
                      </li>
                    ))}
                  </ul>
                  <span className="hidden justify-end lg:col-span-1 lg:flex">
                    <span className="flex size-10 items-center justify-center rounded-full border border-line-strong transition-colors group-hover:border-royal group-hover:bg-royal group-hover:text-white">
                      <ArrowRight className="size-4" aria-hidden />
                      <span className="sr-only">View {c.title}</span>
                    </span>
                  </span>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden bg-navy-900 py-24 text-white lg:py-32">
        <div aria-hidden className="bg-grid-dark mask-radial absolute inset-0" />
        <div className="container-x relative">
          <SectionHeading tone="dark" eyebrow="How we work" title="From Challenge to Intelligent Solution." />
          <div className="mt-16">
            <ProcessSteps steps={steps} />
          </div>
        </div>
      </section>

      <section className="container-x py-24 lg:py-32">
        <div className="grid gap-16 lg:grid-cols-2">
          <div>
            <SectionHeading eyebrow="Engagement models" title="Ways to work with us." />
            <ul className="mt-10 grid gap-4">
              {models.map((m, i) => (
                <Reveal as="li" key={m.title} delay={i * 0.06} className="rounded-[var(--radius-lg)] border border-line p-6">
                  <h3 className="font-display text-lg font-semibold">{m.title}</h3>
                  <p className="mt-2 leading-relaxed text-muted">{m.text}</p>
                </Reveal>
              ))}
            </ul>
          </div>
          <div>
            <SectionHeading
              eyebrow="Sectors"
              title="Built for demanding environments."
              description="Our capabilities apply wherever operations, data and devices meet. Sectors we design solutions for include:"
            />
            <Reveal delay={0.1}>
              <ul className="mt-10 grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-lg)] border border-line bg-line">
                {sectors.map((s) => (
                  <li key={s} className="bg-white px-5 py-5 font-medium text-navy-900">
                    {s}
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>
        </div>
      </section>

      <CtaBand
        title="Have a Challenge Worth Solving?"
        primary={{ label: "Request a Consultation", href: "/contact?type=technologies" }}
        whatsapp={{ context: "technologies", label: "Discuss Your Project" }}
      />
    </>
  );
}

// Applies SEO titles/descriptions approved in the admin panel (/admin/seo); unchanged when there are none.
export const generateMetadata = withSeoOverrides(metadata);
