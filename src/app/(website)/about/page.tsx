import Link from "next/link";
import { seoMetadata } from "@/lib/academy/seo";
import { site } from "@/lib/academy/site";
import { PageHero } from "@/components/website/sections/page-hero";
import { CtaBand } from "@/components/website/sections/cta-band";

export async function generateMetadata() {
  return seoMetadata({
  title: "About Cognicsa Academy — Practical AI Education in Bengaluru",
  description: "Cognicsa Academy is the education division of Cognicsa, teaching practical AI, machine learning and software development in Bengaluru and across India.",
  path: "/about",
});
}

export default function AboutPage() {
  return (
    <>
      <PageHero crumbs={[{ name: "About", path: "/about" }]} eyebrow="About" title="About Cognicsa Academy" lead={`The education division of Cognicsa, based in ${site.city}. We teach the skills technology teams actually use.`} />
      <section className="container-x grid gap-12 py-16 lg:grid-cols-12 lg:py-24">
        <div className="space-y-5 leading-relaxed text-muted lg:col-span-7">
          <h2 className="font-display text-3xl font-semibold tracking-tight text-navy-900">Why the Academy exists</h2>
          <p>Cognicsa is a technology and engineering company working across software, applied AI and embedded systems. Cognicsa Academy exists to pass that practical perspective to learners: students who want to be industry ready, and professionals who want to apply AI responsibly.</p>
          <p>We teach fundamentals first, then applied AI, with every programme organised around projects that learners build, document and present. We are open about what we do not do: we do not guarantee placements, and we do not publish fees, dates or results that we cannot stand behind.</p>
          <h2 className="pt-4 font-display text-3xl font-semibold tracking-tight text-navy-900">How we teach</h2>
          <ul className="space-y-2">{["Projects every week, reviewed with written feedback", "Git, code review and teamwork from the first programme", "Evaluation and responsible AI built into the curriculum", "Counselling before enrolment so you choose the right path"].map((t) => <li key={t} className="flex gap-3"><span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-royal" aria-hidden />{t}</li>)}</ul>
        </div>
        <aside className="rounded-[var(--radius-lg)] bg-navy-900 p-8 text-white lg:col-span-5">
          <h2 className="font-display text-2xl font-semibold text-white">Part of Cognicsa</h2>
          <p className="mt-3 leading-relaxed text-white/65">Cognicsa Academy sits alongside Cognicsa Technologies and Cognicsa Innovations.</p>
          <a href={site.parentUrl} className="mt-6 inline-block font-semibold text-sky hover:text-white">Visit cognicsa.com →</a>
          <p className="mt-8 text-sm text-white/50">Looking for a course? <Link href="/courses" className="text-white underline-offset-2 hover:underline">Browse programmes</Link>.</p>
        </aside>
      </section>
      <CtaBand />
    </>
  );
}
