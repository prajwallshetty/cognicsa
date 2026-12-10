import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import { PageHero } from "@/components/sections/page-hero";
import { SectionHeading } from "@/components/sections/section-heading";
import { DivisionCards } from "@/components/sections/division-cards";
import { CtaBand } from "@/components/sections/cta-band";
import { Reveal } from "@/components/motion/reveal";
import { pageMetadata } from "@/lib/seo";
import { SocialLinks } from "@/components/layout/social-links";
import { withSeoOverrides } from "@/lib/seo/page-metadata";

const metadata: Metadata = pageMetadata({
  title: "About Us",
  description:
    "Cognicsa is a technology and engineering company in Bengaluru, India and Warsaw, Poland, combining software, artificial intelligence, connected systems, education and product innovation.",
  path: "/about",
});

const values = [
  { title: "Engineering integrity", text: "We say what technology can and cannot do, and we build it properly." },
  { title: "Practical intelligence", text: "AI and automation are tools for outcomes. We use them where they make a measurable difference." },
  { title: "Craft and clarity", text: "Clean architecture, readable code and clear communication are part of the deliverable." },
  { title: "Learning as a discipline", text: "We teach what we practise and practise what we teach — the Academy keeps us sharp." },
  { title: "Long-term partnership", text: "We measure success by what still works, and still matters, years after launch." },
  { title: "Responsible technology", text: "Privacy, security and the people affected by our systems are design inputs, not afterthoughts." },
];

export default function AboutPage() {
  return (
    <>
      <PageHero
        pageType="AboutPage"
        crumbs={[{ name: "About Us", path: "/about" }]}
        eyebrow="About Cognicsa"
        title="An engineering company for what comes next."
        highlight={["engineering"]}
        intro="Cognicsa brings together technology delivery, technical education and product innovation in one organisation — because each makes the others stronger."
      />

      <section className="container-x py-24 lg:py-32">
        <div className="grid gap-14 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <SectionHeading eyebrow="Who we are" title="Technology Beyond Boundaries." />
          </div>
          <Reveal className="space-y-6 text-lg leading-relaxed text-muted lg:col-span-6 lg:col-start-7 lg:pt-14">
            <p className="text-xl text-ink">
              Cognicsa is a technology and engineering company. We design and build software, AI systems, embedded electronics and automation for
              organisations that need technology to deliver real outcomes.
            </p>
            <p>
              We believe the most valuable problems sit between disciplines — where software meets hardware, where data meets operations, where new
              tools meet the people who must use them. So we built a company that spans those boundaries.
            </p>
            <p>
              Alongside client work, we invest in two things that shape the future of our industry: developing skilled technology professionals
              through Cognicsa Academy, and building our own products through Cognicsa Innovations.
            </p>
          </Reveal>
        </div>
      </section>

      <section className="relative overflow-hidden bg-navy-900 py-24 text-white lg:py-32">
        <div aria-hidden className="bg-grid-dark mask-radial absolute inset-0" />
        <div className="container-x relative grid gap-10 md:grid-cols-2">
          {[
            { k: "Mission", v: "To engineer intelligent, dependable technology and develop the people who build it — creating meaningful outcomes for businesses, learners and industries." },
            { k: "Vision", v: "To be a trusted global technology company known for engineering depth, practical intelligence and the talent and products it brings into the world." },
          ].map((x, i) => (
            <Reveal key={x.k} delay={i * 0.1} className="rounded-[var(--radius-xl)] border border-white/10 bg-white/[0.03] p-8 sm:p-10">
              <p className="eyebrow text-sky">{x.k}</p>
              <p className="mt-6 font-display text-2xl leading-snug font-medium text-white sm:text-[1.75rem]">{x.v}</p>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="bg-mist py-24 lg:py-32">
        <div className="container-x">
          <SectionHeading eyebrow="Structure" title="Three divisions, one standard." description="Each division has its own focus and shares the same engineering culture, people and principles." />
          <div className="mt-14">
            <DivisionCards />
          </div>
        </div>
      </section>

      <section className="container-x py-24 lg:py-32">
        <SectionHeading eyebrow="Values" title="What guides our work." />
        <ul className="mt-14 grid gap-x-10 border-t border-line sm:grid-cols-2 lg:grid-cols-3">
          {values.map((v, i) => (
            <Reveal as="li" key={v.title} delay={(i % 3) * 0.06} className="border-b border-line py-9">
              <span className="font-mono text-xs text-royal">{String(i + 1).padStart(2, "0")}</span>
              <h3 className="mt-5 font-display text-xl font-semibold">{v.title}</h3>
              <p className="mt-3 leading-relaxed text-muted">{v.text}</p>
            </Reveal>
          ))}
        </ul>
        <Reveal className="mt-16 rounded-[var(--radius-xl)] border border-line p-8 sm:p-10" data-section="reach">
          <h3 className="font-display text-2xl font-semibold">Working across India and Poland.</h3>
          <p className="mt-3 max-w-3xl leading-relaxed text-muted">
            Cognicsa works from Bengaluru, India and Warsaw, Poland. Our software, AI and automation, hardware and IoT, and digital transformation teams work with organisations in both countries, and the Academy trains people for the same technology industry.
          </p>
          <p className="mt-4 text-sm text-muted">Follow Cognicsa:</p>
          <SocialLinks ariaLabel="Cognicsa on social media" className="mt-2 flex flex-wrap gap-x-6 gap-y-2" linkClass="inline-flex items-center gap-1 font-medium text-royal hover:text-cobalt" />
        </Reveal>
        <Reveal className="mt-8 flex flex-col items-start justify-between gap-6 rounded-[var(--radius-xl)] border border-line bg-mist p-8 sm:flex-row sm:items-center sm:p-10">
          <div>
            <h3 className="font-display text-2xl font-semibold">Work with us, or join us.</h3>
            <p className="mt-2 text-muted">We are always glad to hear from engineers, educators and partners who share our standards.</p>
          </div>
          <Link href="/contact?type=general" className="group inline-flex items-center gap-2 font-semibold text-royal hover:text-cobalt">
            Get in touch <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden />
          </Link>
        </Reveal>
      </section>

      <CtaBand />
    </>
  );
}

// Applies SEO titles/descriptions approved in the admin panel (/admin/seo); unchanged when there are none.
export const generateMetadata = withSeoOverrides(metadata);
