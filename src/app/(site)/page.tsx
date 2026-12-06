import Link from "next/link";
import type { Metadata } from "next";
import {
  ArrowRight,
  ArrowUpRight,
  BrainCircuit,
  Boxes,
  Code2,
  Cpu,
  FlaskConical,
  GraduationCap,
  Mail,
  Presentation,
  RadioTower,
  Workflow,
} from "lucide-react";
import { withSeoOverrides } from "@/lib/seo/page-metadata";
import { Button } from "@/components/ui/button";
import { CssWordReveal } from "@/components/motion/css-word-reveal";
import { Reveal } from "@/components/motion/reveal";
import { SectionHeading } from "@/components/sections/section-heading";
import { HeroSystem } from "@/components/home/hero-system";
import { DivisionPanels } from "@/components/home/division-panels";
import { CapabilityBento } from "@/components/home/capability-bento";
import { ApproachFlow } from "@/components/home/approach-flow";
import { TechStack } from "@/components/home/tech-stack";
import { AcademyLab } from "@/components/home/academy-lab";
import { InnovationsArt } from "@/components/visuals/division-art";
import { site } from "@/lib/site";
import { JsonLd, pageMetadata, webPageLd } from "@/lib/seo";
import { WhatsAppCta } from "@/components/whatsapp/whatsapp-cta";

const description =
  "Cognicsa delivers intelligent software, AI applications, embedded systems, industrial automation and professional technology education through its Technologies, Academy and Innovations divisions.";

const metadata: Metadata = pageMetadata({
  title: `${site.name} | AI, Software Engineering & Technology Solutions`,
  description,
  path: "/",
  absolute: true,
});

const heroDivisions = [
  { name: "Technologies", text: "Software, AI, embedded & automation", href: "/technologies", icon: Cpu },
  { name: "Academy", text: "Technology education & training", href: "/academy", icon: GraduationCap },
  { name: "Innovations", text: "Products, research & intelligent systems", href: "/innovations", icon: FlaskConical },
];

const disciplines = [
  "Artificial Intelligence",
  "Software Engineering",
  "Enterprise Systems",
  "Embedded Systems",
  "Electronics",
  "Industrial Automation",
  "Technology Education",
  "Product Innovation",
];

const programmes = [
  { title: "AI & Applied Technology", text: "Python, machine learning, generative AI and automation.", icon: BrainCircuit, href: "/academy/programmes#ai-applied-technology" },
  { title: "Software Development", text: "Full-stack, frontend, backend, databases and APIs.", icon: Code2, href: "/academy/programmes#software-development" },
  { title: "Practical Workshops", text: "Two-day AI workshops, bootcamps and corporate training.", icon: Presentation, href: "/academy/workshops" },
];

const finishingPhases: { name: string; start: number; span: number }[] = [
  { name: "Foundations", start: 1, span: 1 },
  { name: "Engineering practice", start: 2, span: 1 },
  { name: "Applied AI", start: 3, span: 2 },
  { name: "Industry projects", start: 4, span: 2 },
  { name: "Career readiness", start: 6, span: 1 },
];

const innovationAreas = [
  { title: "Product development", text: "Business platforms and AI-powered applications we design, own and support.", icon: Boxes },
  { title: "Research & development", text: "Applied AI, automation and embedded research turned into capability.", icon: FlaskConical },
  { title: "SaaS products", text: "Cloud software built on secure, observable, multi-tenant foundations.", icon: Workflow },
  { title: "Intelligent systems", text: "Connected hardware, IoT products and edge AI.", icon: RadioTower },
  { title: "Hardware-software integration", text: "Devices, firmware and software engineered as one ecosystem.", icon: Cpu },
];

const reasons = [
  { title: "Cross-disciplinary capability", text: "Software, AI, electronics and automation in one team — so problems that cross boundaries get solved, not handed off." },
  { title: "Engineering-led problem solving", text: "Architecture, evidence and maintainability come before trends. We choose the simplest technology that achieves the outcome." },
  { title: "Software and hardware integration", text: "From firmware and sensors to cloud platforms and interfaces, we engineer the whole system." },
  { title: "Applied artificial intelligence", text: "AI built into real applications and workflows, with evaluation, guardrails and monitoring." },
  { title: "Practical technology education", text: "Through Cognicsa Academy we teach what we practise — and stay close to new tools and new talent." },
  { title: "Continuous product innovation", text: "Cognicsa Innovations keeps us researching, prototyping and building products of our own." },
];

export default function HomePage() {
  return (
    <>
      <JsonLd data={webPageLd({ path: "/", name: "Cognicsa — AI, software engineering and technology solutions", description })} />
      {/* =============================================================== HERO */}
      <section className="relative overflow-hidden bg-white">
        <div aria-hidden className="bg-grid absolute inset-y-0 right-0 w-[60%] [mask-image:linear-gradient(to_left,black,transparent)]" />

        <div className="container-x relative grid items-center gap-12 pt-10 pb-14 lg:grid-cols-12 lg:gap-12 lg:pt-14 lg:pb-16 xl:gap-16">
          <div className="lg:col-span-5">
            <p className="inline-flex animate-fade-up items-center gap-2.5 rounded-full border border-line bg-white py-1 pr-3.5 pl-1 text-[0.8125rem] font-medium text-navy-900 shadow-[0_1px_2px_rgb(16_27_53/0.05)]">
              <span className="flex h-6 items-center rounded-full bg-navy-900 px-2.5 font-mono text-[0.625rem] tracking-[0.12em] text-white uppercase">
                Cognicsa
              </span>
              Engineering Intelligence. Building What&apos;s Next.
            </p>
            <CssWordReveal
              text="Technology That Moves Business Forward."
              highlight={["Forward."]}
              delay={0.1}
              className="mt-7 font-display text-[2.625rem] leading-[1.04] font-semibold tracking-[-0.04em] text-navy-900 sm:text-[3.25rem] lg:text-[3rem] xl:text-[3.5rem]"
            />
            <p className="mt-6 max-w-[34rem] animate-fade-up text-lg leading-relaxed text-muted" style={{ animationDelay: "0.4s" }}>
              We engineer intelligent software, advanced systems and practical technology solutions — while developing the talent and products
              that shape tomorrow.
            </p>
            <div className="mt-9 flex animate-fade-up flex-wrap gap-3" style={{ animationDelay: "0.5s" }}>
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

            <ul className="mt-10 animate-fade-up divide-y divide-line border-y border-line" style={{ animationDelay: "0.6s" }} aria-label="Our divisions">
              {heroDivisions.map((d) => (
                <li key={d.href}>
                  <Link href={d.href} className="group flex items-center gap-4 py-3.5">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-royal-soft text-royal transition-colors group-hover:bg-royal group-hover:text-white">
                      <d.icon className="size-[1.125rem]" strokeWidth={1.75} aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[0.9375rem] font-semibold text-navy-900">Cognicsa {d.name}</span>
                      <span className="block truncate text-sm text-muted">{d.text}</span>
                    </span>
                    <ArrowUpRight
                      className="size-4 text-subtle transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-royal"
                      aria-hidden
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="animate-fade-up lg:col-span-7" style={{ animationDelay: "0.25s" }}>
            <HeroSystem />
          </div>
        </div>

        {/* discipline band */}
        <div className="relative border-t border-line bg-mist">
          <ul className="container-x flex flex-wrap items-center justify-center gap-x-7 gap-y-2 py-5 xl:justify-between xl:gap-x-4" aria-label="Disciplines">
            {disciplines.map((d) => (
              <li key={d} className="flex items-center gap-2 text-[0.8125rem] font-medium whitespace-nowrap text-navy-900/75">
                <span aria-hidden className="size-1 rounded-full bg-royal/50" />
                {d}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ========================================================== DIVISIONS */}
      <section id="explore" aria-labelledby="explore-heading" className="scroll-mt-24 container-x py-24 lg:py-28">
        <div className="grid items-end gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <p className="eyebrow flex items-center gap-3">
              <span aria-hidden className="h-px w-6 bg-royal/60" />
              Our divisions
            </p>
            <h2 id="explore-heading" className="mt-5 font-display text-[2.125rem] leading-[1.08] font-semibold tracking-[-0.03em] text-navy-900 sm:text-5xl">
              Explore Cognicsa
            </h2>
          </div>
          <Reveal className="lg:col-span-5">
            <p className="text-lg leading-relaxed text-muted">Three focused divisions. One vision for intelligent technology.</p>
          </Reveal>
        </div>
        <Reveal delay={0.1} className="mt-14">
          <DivisionPanels />
        </Reveal>
      </section>

      {/* ======================================================= CAPABILITIES */}
      <section className="relative bg-mist py-24 lg:py-28">
        <div className="container-x">
          <div className="grid items-end gap-8 lg:grid-cols-12">
            <SectionHeading eyebrow="Capabilities" title="Where Technology Meets Engineering." className="lg:col-span-7" />
            <Reveal className="lg:col-span-5">
              <p className="text-lg leading-relaxed text-muted">
                Six capabilities, one engineering standard — from the model and the application to the device and the factory floor.
              </p>
            </Reveal>
          </div>
          <div className="mt-14">
            <CapabilityBento />
          </div>
        </div>
      </section>

      {/* =========================================================== APPROACH */}
      <section className="container-x py-24 lg:py-32">
        <SectionHeading
          align="center"
          eyebrow="Engineering approach"
          title="From Complex Challenges to Practical Solutions."
          description="One disciplined path, whether it is a two-week prototype or a multi-year platform."
        />
        <div className="mt-16 lg:mt-20">
          <ApproachFlow />
        </div>
      </section>

      {/* ================================================= TECHNOLOGIES (dark) */}
      <section className="relative overflow-hidden bg-navy-900 py-24 text-white lg:py-32">
        <div aria-hidden className="bg-grid-dark absolute inset-0 [mask-image:radial-gradient(ellipse_at_70%_50%,black,transparent_70%)]" />
        <div className="container-x relative">
          <div className="grid items-end gap-8 lg:grid-cols-12">
            <SectionHeading tone="dark" eyebrow="Cognicsa Technologies" title="Engineering depth across the full technology stack." className="lg:col-span-7" />
            <Reveal className="lg:col-span-5">
              <p className="text-lg leading-relaxed text-white/65">
                Real problems span layers — an AI model is only useful inside an application, connected to data, devices and the people who rely
                on it. We engineer every layer, and the connections between them.
              </p>
            </Reveal>
          </div>
          <div className="mt-16">
            <TechStack />
          </div>
          <Reveal className="mt-14 flex flex-wrap items-center gap-4 border-t border-white/10 pt-10">
            <Button asChild variant="light" size="lg">
              <Link href="/technologies">
                Explore Cognicsa Technologies <ArrowRight />
              </Link>
            </Button>
            <Button asChild variant="outlineLight" size="lg">
              <Link href="/contact?type=general">Discuss Your Project</Link>
            </Button>
          </Reveal>
        </div>
      </section>

      {/* ============================================================ ACADEMY */}
      <section className="container-x py-24 lg:py-32">
        <div className="grid items-center gap-16 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-5">
            <SectionHeading
              eyebrow="Cognicsa Academy"
              title="Learn. Build. Become Industry Ready."
              description="Programmes designed and taught by people who build technology — where every skill is practised on a real project."
            />
            <Reveal delay={0.1}>
              <ul className="mt-10 space-y-1">
                {programmes.map((p) => (
                  <li key={p.title}>
                    <Link href={p.href} className="group -mx-3 flex items-start gap-4 rounded-[var(--radius-md)] p-3 transition-colors hover:bg-mist">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-[10px] border border-line bg-white text-royal">
                        <p.icon className="size-5" strokeWidth={1.6} aria-hidden />
                      </span>
                      <span className="flex-1">
                        <span className="block font-semibold text-navy-900 group-hover:text-royal">{p.title}</span>
                        <span className="block text-[0.9375rem] text-muted">{p.text}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>

          <Reveal delay={0.15} className="sm:pb-16 lg:col-span-7 lg:pl-6">
            <AcademyLab />
          </Reveal>
        </div>

        {/* AI Finishing School */}
        <Reveal className="mt-20">
          <Link
            href="/academy/programmes/ai-finishing-school"
            className="group relative grid gap-10 overflow-hidden rounded-[var(--radius-xl)] border border-line bg-mist p-7 transition-shadow hover:shadow-lift sm:p-10 lg:grid-cols-12 lg:items-center lg:p-12"
          >
            <div className="lg:col-span-5">
              <div className="flex flex-wrap items-center gap-3">
                <span className="rounded-full bg-navy-900 px-3 py-1 font-mono text-[0.6875rem] tracking-[0.12em] text-white uppercase">Flagship programme</span>
                <span className="font-mono text-xs text-muted">Up to six months</span>
              </div>
              <h3 className="mt-5 font-display text-3xl font-semibold tracking-tight sm:text-4xl">AI Finishing School</h3>
              <p className="mt-4 leading-relaxed text-muted">
                An industry-readiness programme combining programming foundations, applied AI, team projects, Git, portfolio development,
                technical assessments and interview preparation.
              </p>
              <span className="mt-7 inline-flex items-center gap-2 font-semibold text-navy-900 transition-colors group-hover:text-royal">
                View the programme
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden />
              </span>
            </div>
            <div className="lg:col-span-7">
              <div className="grid grid-cols-[8.5rem_1fr] gap-x-4 sm:grid-cols-[10.5rem_1fr]">
                <span />
                <div className="grid grid-cols-6 font-mono text-[0.6875rem] text-subtle" aria-hidden>
                  {["M1", "M2", "M3", "M4", "M5", "M6"].map((m) => (
                    <span key={m} className="border-l border-line-strong pl-1.5">
                      {m}
                    </span>
                  ))}
                </div>
              </div>
              <ol className="mt-3 space-y-2.5">
                {finishingPhases.map((p, i) => (
                  <li key={p.name} className="grid grid-cols-[8.5rem_1fr] items-center gap-x-4 sm:grid-cols-[10.5rem_1fr]">
                    <span className="text-[0.8125rem] font-medium text-navy-900">{p.name}</span>
                    <span className="grid h-8 grid-cols-6 rounded-[8px] bg-white ring-1 ring-line">
                      <span
                        className="m-1 rounded-[5px] bg-cobalt transition-opacity duration-500"
                        style={{ gridColumn: `${p.start} / span ${p.span}`, opacity: 0.55 + i * 0.1 }}
                      />
                    </span>
                  </li>
                ))}
              </ol>
              <p className="mt-4 text-xs text-subtle">Indicative schedule. The core curriculum runs four months; extended projects continue up to six.</p>
            </div>
          </Link>
        </Reveal>
        <Reveal className="mt-8 flex justify-center">
          <Button asChild size="lg" variant="secondary">
            <Link href="/academy">
              Explore Cognicsa Academy <ArrowRight />
            </Link>
          </Button>
        </Reveal>
      </section>

      {/* ======================================================== INNOVATIONS */}
      <section className="bg-mist py-24 lg:py-32">
        <div className="container-x">
          <div className="grid items-end gap-8 lg:grid-cols-12">
            <SectionHeading eyebrow="Cognicsa Innovations" title="Building the Next Generation of Technology." className="lg:col-span-7" />
            <Reveal className="lg:col-span-5">
              <p className="text-lg leading-relaxed text-muted">
                Our innovation division researches, prototypes and engineers products of our own — moving ideas through clear stages from research
                to release.
              </p>
            </Reveal>
          </div>

          <div className="mt-14 grid gap-5 lg:grid-cols-12">
            <Reveal className="lg:col-span-7">
              <div className="relative flex h-full min-h-[28rem] flex-col overflow-hidden rounded-[var(--radius-xl)] bg-cobalt text-white">
                <InnovationsArt slice className="absolute inset-x-0 top-0 h-[70%] w-full" />
                <div className="relative mt-auto bg-gradient-to-t from-navy-950/85 via-navy-950/50 to-transparent p-7 pt-24 sm:p-9 sm:pt-28">
                  <p className="font-mono text-[0.6875rem] tracking-[0.14em] text-sky uppercase">Product pipeline</p>
                  <ol className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {["Research", "Prototype", "Pilot", "Release"].map((s, i) => (
                      <li key={s} className="rounded-[10px] border border-white/15 bg-white/[0.06] px-3 py-2.5">
                        <span className="block font-mono text-[0.625rem] text-white/50">{String(i + 1).padStart(2, "0")}</span>
                        <span className="mt-0.5 block text-sm font-semibold">{s}</span>
                      </li>
                    ))}
                  </ol>
                  <p className="mt-5 max-w-lg text-sm leading-relaxed text-white/70">
                    Products are showcased publicly as they reach pilot and release, with their stage shown openly.
                  </p>
                </div>
              </div>
            </Reveal>

            <Reveal delay={0.1} className="lg:col-span-5">
              <div className="flex h-full flex-col rounded-[var(--radius-xl)] border border-line bg-white p-7 sm:p-9">
                <ul className="divide-y divide-line">
                  {innovationAreas.map((a) => (
                    <li key={a.title} className="flex gap-4 py-4 first:pt-0">
                      <a.icon className="mt-0.5 size-5 shrink-0 text-royal" strokeWidth={1.6} aria-hidden />
                      <span>
                        <span className="block font-semibold text-navy-900">{a.title}</span>
                        <span className="block text-[0.9375rem] leading-relaxed text-muted">{a.text}</span>
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="mt-auto flex flex-wrap gap-3 pt-6">
                  <Button asChild>
                    <Link href="/innovations">
                      Explore Innovations <ArrowRight />
                    </Link>
                  </Button>
                  <Button asChild variant="secondary">
                    <Link href="/innovations#partner">Partner With Us</Link>
                  </Button>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ======================================================= WHY COGNICSA */}
      <section className="container-x py-24 lg:py-32">
        <div className="grid gap-14 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div className="lg:sticky lg:top-28">
              <SectionHeading
                eyebrow="Why Cognicsa"
                title="Built Around Engineering. Driven by Intelligence."
                description="What clients, learners and partners can expect from working with us."
              />
              <Reveal delay={0.1}>
                <Link href="/about" className="group mt-8 inline-flex items-center gap-2 font-semibold text-royal hover:text-cobalt">
                  About Cognicsa
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden />
                </Link>
              </Reveal>
            </div>
          </div>
          <ol className="grid gap-x-10 sm:grid-cols-2 lg:col-span-7">
            {reasons.map((r, i) => (
              <Reveal as="li" key={r.title} delay={(i % 2) * 0.08} className="border-t border-line py-8">
                <span className="font-display text-5xl font-semibold tracking-tight text-transparent [-webkit-text-stroke:1px_var(--color-royal)]">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h3 className="mt-4 font-display text-xl font-semibold">{r.title}</h3>
                <p className="mt-2.5 leading-relaxed text-muted">{r.text}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* ========================================================= FINAL CTA */}
      <section className="container-x pb-24 lg:pb-32">
        <Reveal>
          <div className="relative isolate grid gap-10 overflow-hidden rounded-[var(--radius-xl)] bg-navy-900 px-7 py-14 sm:px-12 lg:grid-cols-12 lg:items-end lg:px-16 lg:py-20">
            <div aria-hidden className="bg-grid-dark absolute inset-0 -z-10 [mask-image:linear-gradient(to_right,black,transparent)]" />
            <svg aria-hidden viewBox="0 0 400 200" className="absolute top-0 right-0 -z-10 hidden w-[34rem] opacity-40 lg:block">
              <path d="M0 160 H120 V80 H260 V20 H400" fill="none" stroke="#3d75f5" strokeWidth="1.5" />
              <path d="M60 200 V120 H200 V60 H400" fill="none" stroke="#0a9dfc" strokeWidth="1.5" strokeDasharray="3 6" className="animate-dash" />
              <circle cx="120" cy="80" r="4" fill="#3d75f5" />
              <circle cx="260" cy="20" r="4" fill="#3d75f5" />
              <circle cx="200" cy="60" r="4" fill="#0a9dfc" />
            </svg>
            <h2 className="font-display text-[2.375rem] leading-[1.05] font-semibold tracking-[-0.035em] text-white sm:text-5xl lg:col-span-7 lg:text-[3.75rem]">
              Let&apos;s Build Something Meaningful.
            </h2>
            <div className="lg:col-span-5">
              <p className="text-lg leading-relaxed text-white/70">
                Have an idea, a business challenge or a technology opportunity? Let&apos;s explore what we can create together.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
                <Button asChild variant="light" size="lg">
                  <Link href="/contact">
                    Start a Conversation <ArrowRight className="transition-transform group-hover/btn:translate-x-0.5" />
                  </Link>
                </Button>
                <WhatsAppCta context="general" label="Chat with Cognicsa" placement="home_final_cta" variant="outlineLight" />
                <a href={`mailto:${site.contact.email}`} className="inline-flex items-center gap-2 text-white/75 transition-colors hover:text-white">
                  <Mail className="size-4" aria-hidden /> {site.contact.email}
                </a>
              </div>
            </div>
          </div>
        </Reveal>
      </section>
    </>
  );
}

// Applies SEO titles/descriptions approved in the admin panel (/admin/seo); unchanged when there are none.
export const generateMetadata = withSeoOverrides(metadata);
