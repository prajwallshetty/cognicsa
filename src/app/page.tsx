import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, ArrowUpRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CssWordReveal } from "@/components/motion/css-word-reveal";
import { Reveal } from "@/components/motion/reveal";
import { HeroVisual } from "@/components/visuals/hero-visual";
import { AcademyArt } from "@/components/visuals/division-art";
import { SectionHeading } from "@/components/sections/section-heading";
import { DivisionCards } from "@/components/sections/division-cards";
import { CapabilityGrid } from "@/components/sections/capability-grid";
import { ProcessSteps } from "@/components/sections/process-steps";
import { CtaBand } from "@/components/sections/cta-band";
import { ProductShowcase } from "@/components/sections/product-showcase";
import { homeCapabilities } from "@/lib/content/technologies";
import { tracks } from "@/lib/content/academy";
import { innovationAreas } from "@/lib/content/innovations";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: { absolute: `${site.name} — ${site.tagline}` },
  description:
    "Cognicsa builds intelligent software, AI systems, embedded and automation solutions, delivers practical technology education and develops new technology products.",
  alternates: { canonical: "/" },
};

const approach = [
  { step: "01", title: "Understand", description: "Understand the business, technology and operational challenges." },
  { step: "02", title: "Engineer", description: "Design the right technical architecture and solution." },
  { step: "03", title: "Build", description: "Develop, integrate and validate the solution." },
  { step: "04", title: "Evolve", description: "Improve, optimise and support long-term growth." },
];

const differentiators = [
  { title: "Engineering-led approach", text: "Decisions are grounded in architecture, evidence and long-term maintainability — not trends." },
  { title: "Cross-disciplinary expertise", text: "Software, AI, electronics and automation under one roof, so complex problems don't fall between teams." },
  { title: "Practical problem solving", text: "We start with the outcome that matters and choose the simplest technology that achieves it." },
  { title: "AI integrated with real applications", text: "AI is engineered into working systems and workflows, with evaluation and guardrails built in." },
  { title: "Software and hardware capabilities", text: "From firmware and sensors to cloud platforms and interfaces — the full stack, end to end." },
  { title: "Continuous learning and innovation", text: "Our Academy and Innovations divisions keep our teams close to new tools, techniques and talent." },
];

const disciplines = ["Software", "Artificial Intelligence", "Embedded", "Automation", "Education", "Products"];

export default function HomePage() {
  return (
    <>
      {/* ---------------------------------------------------- HERO */}
      <section className="relative -mt-[4.5rem] overflow-hidden bg-mist pt-[4.5rem]">
        <div aria-hidden className="bg-grid mask-radial absolute inset-0" />
        <div aria-hidden className="absolute top-[-20%] right-[-15%] h-[48rem] w-[48rem] rounded-full bg-electric/15 blur-[140px]" />
        <div aria-hidden className="absolute bottom-[-30%] left-[-10%] h-[30rem] w-[30rem] rounded-full bg-sky/10 blur-[120px]" />

        <div className="container-x relative grid items-center gap-6 pt-12 pb-10 lg:grid-cols-12 lg:gap-8 lg:pt-16 lg:pb-16">
          <div className="lg:col-span-6 xl:col-span-6">
            <p className="eyebrow inline-flex animate-fade-up items-center gap-2.5 rounded-full border border-line bg-white/70 px-3.5 py-1.5 backdrop-blur">
              <span className="relative flex size-2">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-sky opacity-60 motion-reduce:hidden" />
                <span className="relative inline-flex size-2 rounded-full bg-sky" />
              </span>
              Technology · Academy · Innovations
            </p>
            <CssWordReveal
              text={"Engineering Intelligence.\nBuilding What's Next."}
              highlight={["Intelligence."]}
              delay={0.1}
              className="mt-7 font-display text-[2.625rem] leading-[1.06] font-semibold tracking-[-0.04em] text-navy-900 sm:text-[3.5rem] lg:text-[3.25rem] xl:text-[4rem]"
            />
            <p className="mt-7 max-w-xl animate-fade-up text-lg leading-relaxed text-muted sm:text-xl" style={{ animationDelay: "0.45s" }}>
              From intelligent software and advanced engineering to technology education and product innovation, Cognicsa builds solutions
              that move businesses and industries forward.
            </p>
            <div className="mt-10 flex animate-fade-up flex-wrap gap-3" style={{ animationDelay: "0.55s" }}>
              <Button asChild size="lg">
                <Link href="/technologies">
                  Explore Our Capabilities
                  <ArrowRight className="transition-transform group-hover/btn:translate-x-0.5" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="secondary">
                <Link href="/contact">Work With Us</Link>
              </Button>
            </div>
          </div>
          <div className="relative mx-auto w-full max-w-[34rem] lg:col-span-6 lg:max-w-none xl:-mr-8">
            <HeroVisual />
          </div>
        </div>

        {/* Division index */}
        <div className="relative border-t border-line/80 bg-white/60 backdrop-blur">
          <ul className="container-x grid divide-y divide-line/80 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            {[
              { n: "01", name: "Technologies", text: "Software, AI & engineering", href: "/technologies" },
              { n: "02", name: "Academy", text: "Practical technology education", href: "/academy" },
              { n: "03", name: "Innovations", text: "Products & research", href: "/innovations" },
            ].map((d, i) => (
              <li key={d.href} className="animate-fade-up" style={{ animationDelay: `${0.7 + i * 0.08}s` }}>
                <Link href={d.href} className="group flex items-center justify-between gap-4 py-5 sm:px-6 sm:first:pl-0 lg:py-6">
                  <span className="flex items-baseline gap-4">
                    <span className="font-mono text-xs text-royal">{d.n}</span>
                    <span>
                      <span className="block font-display font-semibold text-navy-900">Cognicsa {d.name}</span>
                      <span className="block text-sm text-muted">{d.text}</span>
                    </span>
                  </span>
                  <ArrowUpRight className="size-4 text-subtle transition-[color,transform] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-royal" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ---------------------------------------------------- INTRO */}
      <section className="container-x py-24 lg:py-32">
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-6">
            <SectionHeading eyebrow="Introducing Cognicsa" title="Technology Beyond Boundaries." />
          </div>
          <div className="lg:col-span-6 lg:pt-12">
            <Reveal>
              <p className="text-xl leading-relaxed text-ink sm:text-[1.375rem] sm:leading-[1.6]">
                At Cognicsa, we bring together software engineering, artificial intelligence, connected systems and innovation to solve
                real-world challenges.
              </p>
              <p className="mt-6 text-lg leading-relaxed text-muted">
                Our approach combines technical expertise with practical thinking to create technology that delivers meaningful outcomes.
              </p>
              <Link href="/about" className="group mt-8 inline-flex items-center gap-2 font-semibold text-royal hover:text-cobalt">
                About Cognicsa
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden />
              </Link>
            </Reveal>
          </div>
        </div>

        <Reveal delay={0.1} className="mt-20">
          <div className="overflow-hidden rounded-[var(--radius-xl)] border border-line">
            <ul className="grid grid-cols-2 gap-px bg-line sm:grid-cols-3 lg:grid-cols-6">
              {disciplines.map((d, i) => (
                <li
                  key={d}
                  className="group relative flex flex-col justify-between gap-12 bg-mist p-6 transition-colors duration-500 hover:bg-white lg:p-7"
                >
                  <span className="font-mono text-xs text-subtle">{String(i + 1).padStart(2, "0")}</span>
                  <span className="font-display text-lg font-semibold text-navy-900 transition-colors group-hover:text-royal">{d}</span>
                  <span aria-hidden className="absolute inset-x-6 bottom-0 h-0.5 origin-left scale-x-0 bg-gradient-to-r from-cobalt to-sky transition-transform duration-500 group-hover:scale-x-100" />
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      </section>

      {/* ---------------------------------------------------- DIVISIONS */}
      <section className="relative bg-mist py-24 lg:py-32">
        <div className="container-x">
          <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
            <SectionHeading
              eyebrow="Our three divisions"
              title="One company. Three ways we move technology forward."
              description="Each division has its own focus. Together, they form an engineering organisation that builds, teaches and invents."
            />
          </div>
          <div className="mt-14 lg:mt-16">
            <DivisionCards />
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------- CAPABILITIES */}
      <section className="container-x py-24 lg:py-32">
        <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          <SectionHeading eyebrow="Our capabilities" title="Where Intelligence Meets Engineering." />
          <Reveal>
            <Button asChild variant="secondary">
              <Link href="/technologies">
                All capabilities <ArrowRight />
              </Link>
            </Button>
          </Reveal>
        </div>
        <div className="mt-14">
          <CapabilityGrid items={homeCapabilities} />
        </div>
      </section>

      {/* ---------------------------------------------------- APPROACH (dark) */}
      <section className="relative overflow-hidden bg-navy-900 py-24 text-white lg:py-32">
        <div aria-hidden className="bg-grid-dark mask-radial absolute inset-0" />
        <div aria-hidden className="absolute -right-40 -bottom-40 h-[32rem] w-[32rem] rounded-full bg-royal/25 blur-[120px]" />
        <div className="container-x relative">
          <SectionHeading
            tone="dark"
            eyebrow="Our approach"
            title="From Challenge to Intelligent Solution."
            description="A disciplined path from understanding to long-term value — the same on a two-week prototype as on a multi-year platform."
          />
          <div className="mt-16 lg:mt-20">
            <ProcessSteps steps={approach} />
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------- ACADEMY FEATURE */}
      <section className="container-x py-24 lg:py-32">
        <div className="grid items-center gap-14 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-6">
            <SectionHeading
              eyebrow="Cognicsa Academy"
              title="Build Skills That Build the Future."
              description="Practical, project-based programmes that develop the skills industry actually hires for — taught by people who build technology."
            />
            <Reveal delay={0.1}>
              <ul className="mt-10 grid gap-3 sm:grid-cols-2">
                {tracks.map((t) => (
                  <li key={t.id}>
                    <Link href={t.href} className="group flex items-center gap-3 rounded-[var(--radius-md)] border border-line bg-white px-4 py-3.5 transition-colors hover:border-royal/40">
                      <t.icon className="size-5 shrink-0 text-royal" strokeWidth={1.6} aria-hidden />
                      <span className="text-[0.9375rem] font-medium text-navy-900">{t.title}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              <div className="mt-10 flex flex-wrap gap-3">
                <Button asChild>
                  <Link href="/academy">
                    Explore Academy <ArrowRight />
                  </Link>
                </Button>
                <Button asChild variant="secondary">
                  <Link href="/contact?type=academy">Book a Counselling Session</Link>
                </Button>
              </div>
            </Reveal>
          </div>

          <Reveal delay={0.15} className="lg:col-span-6">
            <div className="relative overflow-hidden rounded-[var(--radius-xl)] bg-[linear-gradient(160deg,#eaf0ff,#e6f4ff_55%,#f5f7fa)] p-3 sm:p-4">
              <AcademyArt className="w-full" />
              <div className="relative -mt-4 rounded-[var(--radius-lg)] bg-navy-900 p-7 text-white sm:p-8">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="rounded-full bg-sky/15 px-3 py-1 font-mono text-[0.6875rem] tracking-[0.12em] text-sky uppercase">Flagship programme</span>
                  <span className="font-mono text-xs text-white/50">Up to 6 months</span>
                </div>
                <h3 className="mt-5 font-display text-2xl font-semibold text-white sm:text-3xl">AI Finishing School</h3>
                <p className="mt-3 leading-relaxed text-white/65">
                  An industry-readiness programme combining programming foundations, applied AI, team projects and career preparation.
                </p>
                <ul className="mt-6 grid gap-2.5 text-sm text-white/80 sm:grid-cols-2">
                  {["Applied AI & LLM projects", "Git & collaborative development", "Portfolio & assessments", "Interview preparation"].map((x) => (
                    <li key={x} className="flex items-center gap-2.5">
                      <Check className="size-4 text-sky" aria-hidden /> {x}
                    </li>
                  ))}
                </ul>
                <Link href="/academy/programmes/ai-finishing-school" className="group mt-7 inline-flex items-center gap-2 font-semibold text-white">
                  View programme
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden />
                </Link>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ---------------------------------------------------- INNOVATIONS FEATURE */}
      <section className="relative overflow-hidden bg-mist py-24 lg:py-32">
        <div className="container-x">
          <div className="grid gap-12 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <SectionHeading
                eyebrow="Cognicsa Innovations"
                title="Innovation Is Built, Not Imagined."
                description="Our innovation division turns research and experimentation into technology products — designed, engineered and owned by Cognicsa."
              />
              <Reveal delay={0.1}>
                <div className="mt-10 flex flex-wrap gap-3">
                  <Button asChild>
                    <Link href="/innovations">
                      Explore Innovations <ArrowRight />
                    </Link>
                  </Button>
                  <Button asChild variant="secondary">
                    <Link href="/contact?type=partnership">Partner With Us</Link>
                  </Button>
                </div>
              </Reveal>
            </div>
            <ul className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
              {innovationAreas.map((a, i) => (
                <Reveal as="li" key={a.id} delay={i * 0.08}>
                  <Link href={`/innovations#${a.id}`} className="group block h-full rounded-[var(--radius-lg)] border border-line bg-white p-7 transition-[border-color,box-shadow,transform] duration-500 hover:-translate-y-1 hover:border-royal/30 hover:shadow-lift">
                    <a.icon className="size-6 text-royal" strokeWidth={1.6} aria-hidden />
                    <h3 className="mt-6 font-display text-xl font-semibold">{a.title}</h3>
                    <p className="mt-2.5 text-[0.9375rem] leading-relaxed text-muted">{a.summary}</p>
                  </Link>
                </Reveal>
              ))}
            </ul>
          </div>
          <div className="mt-16">
            <ProductShowcase compact />
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------- WHY COGNICSA */}
      <section className="container-x py-24 lg:py-32">
        <SectionHeading
          eyebrow="Why Cognicsa"
          title="Built on engineering. Driven by outcomes."
          description="What you can expect when you work with us — whether you are a client, a learner or a partner."
        />
        <ul className="mt-16 grid border-t border-line sm:grid-cols-2 lg:grid-cols-3">
          {differentiators.map((d, i) => (
            <Reveal
              as="li"
              key={d.title}
              delay={(i % 3) * 0.08}
              className="border-b border-line py-9 sm:pr-10"
            >
              <span className="font-mono text-xs text-royal">{String(i + 1).padStart(2, "0")}</span>
              <h3 className="mt-5 font-display text-xl font-semibold">{d.title}</h3>
              <p className="mt-3 leading-relaxed text-muted">{d.text}</p>
            </Reveal>
          ))}
        </ul>
      </section>

      <CtaBand />
    </>
  );
}
