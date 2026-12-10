import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import type { Capability } from "@/lib/content/technologies";
import { capabilities } from "@/lib/content/technologies";
import { Button } from "@/components/ui/button";
import { PageHero } from "@/components/sections/page-hero";
import { SectionHeading } from "@/components/sections/section-heading";
import { Faq } from "@/components/sections/faq";
import { CtaBand } from "@/components/sections/cta-band";
import { Reveal } from "@/components/motion/reveal";
import { SpotlightCard } from "@/components/motion/spotlight-card";
import { JsonLd, ORG_ID } from "@/lib/seo";
import { site } from "@/lib/site";

function CapabilityEmblem({ c }: { c: Capability }) {
  return (
    <div className="relative mx-auto aspect-square w-full max-w-sm">
      <div aria-hidden className="absolute inset-0 rounded-[var(--radius-xl)] border border-line bg-white shadow-lift" />
      <div aria-hidden className="bg-grid mask-radial absolute inset-0 rounded-[var(--radius-xl)]" />
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="relative">
          <div aria-hidden className="absolute -inset-10 rounded-full border border-dashed border-royal/25" />
          <div aria-hidden className="absolute -inset-20 rounded-full border border-line" />
          <span className="relative flex size-28 items-center justify-center rounded-[var(--radius-xl)] bg-cobalt text-white">
            <c.icon className="size-12" strokeWidth={1.4} aria-hidden />
          </span>
        </div>
      </div>
      <ul aria-hidden className="absolute inset-x-6 bottom-6 flex flex-wrap justify-center gap-2">
        {(c.stack[0]?.items ?? []).slice(0, 3).map((s) => (
          <li key={s} className="rounded-full border border-line bg-white/90 px-3 py-1 font-mono text-[0.6875rem] text-muted">
            {s}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function CapabilityPage({ c }: { c: Capability }) {
  const others = capabilities.filter((x) => x.slug !== c.slug);
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Service",
          name: c.title,
          serviceType: c.title,
          description: c.metaDescription,
          provider: { "@type": "Organization", name: "Cognicsa Technologies", url: `${site.url}/technologies`, parentOrganization: { "@id": ORG_ID } },
          areaServed: site.areaServed,
          url: new URL(c.href, site.url).toString(),
        }}
      />
      <PageHero
        crumbs={[
          { name: "Technologies", path: "/technologies" },
          { name: c.title, path: c.href },
        ]}
        eyebrow={`Cognicsa Technologies · ${c.title}`}
        title={c.heroTitle}
        intro={c.heroIntro}
        actions={
          <>
            <Button asChild size="lg">
              <Link href="/contact?type=technologies">
                Discuss Your Project <ArrowRight />
              </Link>
            </Button>
            <Button asChild size="lg" variant="secondary">
              <Link href="#capabilities">What we deliver</Link>
            </Button>
          </>
        }
        visual={<CapabilityEmblem c={c} />}
      />

      <section id="capabilities" className="container-x py-24 lg:py-32">
        <SectionHeading eyebrow="Capabilities" title={`What we deliver in ${c.title.toLowerCase()}.`} />
        <ul className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {c.offerings.map((o, i) => (
            <Reveal as="li" key={o.title} delay={(i % 3) * 0.06}>
              <SpotlightCard className="h-full rounded-[var(--radius-lg)] border border-line bg-white p-7 transition-[border-color,box-shadow] duration-500 hover:border-royal/30 hover:shadow-soft">
                <span className="font-mono text-xs text-royal">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="mt-5 font-display text-lg font-semibold">{o.title}</h3>
                <p className="mt-2 leading-relaxed text-muted">{o.description}</p>
              </SpotlightCard>
            </Reveal>
          ))}
        </ul>
      </section>

      {c.scenarios.length > 0 && <section className="relative overflow-hidden bg-navy-900 py-24 text-white lg:py-32">
        <div aria-hidden className="bg-grid-dark mask-radial absolute inset-0" />
        <div className="container-x relative">
          <SectionHeading tone="dark" eyebrow="Where it applies" title="Problems this work is built to solve." />
          <ul className="mt-14 grid gap-5 lg:grid-cols-3">
            {c.scenarios.map((s, i) => (
              <Reveal as="li" key={s.title} delay={i * 0.08}>
                <SpotlightCard dark className="h-full rounded-[var(--radius-lg)] border border-white/10 bg-white/[0.03] p-8">
                  <span className="font-mono text-xs text-sky">Scenario {String(i + 1).padStart(2, "0")}</span>
                  <h3 className="mt-6 font-display text-xl font-semibold text-white">{s.title}</h3>
                  <p className="mt-3 leading-relaxed text-white/60">{s.description}</p>
                </SpotlightCard>
              </Reveal>
            ))}
          </ul>
        </div>
      </section>}

      <section className="container-x py-24 lg:py-32">
        <div className="grid gap-14 lg:grid-cols-2 lg:gap-20">
          <div>
            <SectionHeading eyebrow="Engagement" title="What an engagement includes." />
            <Reveal delay={0.1}>
              <ul className="mt-10 divide-y divide-line border-y border-line">
                {c.deliverables.map((d) => (
                  <li key={d} className="flex items-center gap-4 py-4">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-royal-soft text-royal">
                      <Check className="size-4" aria-hidden />
                    </span>
                    <span className="text-ink">{d}</span>
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>
          <div>
            <SectionHeading eyebrow="Technology" title="Tools we work with." />
            <Reveal delay={0.1}>
              <div className="mt-10 space-y-7">
                {c.stack.map((g) => (
                  <div key={g.group}>
                    <h3 className="font-mono text-xs tracking-[0.12em] text-subtle uppercase">{g.group}</h3>
                    <ul className="mt-3 flex flex-wrap gap-2">
                      {g.items.map((it) => (
                        <li key={it} className="rounded-full border border-line bg-mist px-3.5 py-1.5 text-sm text-ink">
                          {it}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
                <p className="text-sm text-subtle">Technology choices are made per project, based on your existing systems and requirements.</p>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {c.faqs.length > 0 && (
        <div className="bg-mist">
          <Faq items={c.faqs} />
        </div>
      )}

      <section className="container-x pt-24 lg:pt-32">
        <SectionHeading eyebrow="More capabilities" title="Explore related capabilities." />
        <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {others.map((o) => (
            <li key={o.slug}>
              <Link href={o.href} className="group flex h-full flex-col rounded-[var(--radius-lg)] border border-line p-6 transition-[border-color,box-shadow] hover:border-royal/30 hover:shadow-soft">
                <o.icon className="size-6 text-royal" strokeWidth={1.6} aria-hidden />
                <span className="mt-6 font-display text-lg font-semibold text-navy-900">{o.title}</span>
                <span className="mt-auto inline-flex items-center gap-1.5 pt-6 text-sm font-semibold text-royal">
                  Learn more <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <CtaBand
        title="Discuss your project with our engineers."
        text="Share the challenge, the constraints and the outcome you need. We'll respond with clear next steps."
        primary={{ label: "Request a Consultation", href: "/contact?type=technologies" }}
        whatsapp={{ context: "technologies", label: "Discuss Your Project" }}
        secondary={{ label: "Explore Our Capabilities", href: "/technologies" }}
      />
    </>
  );
}
