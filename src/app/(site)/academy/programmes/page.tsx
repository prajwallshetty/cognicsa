import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHero } from "@/components/sections/page-hero";
import { SectionHeading } from "@/components/sections/section-heading";
import { CourseCatalogue } from "@/components/sections/course-catalogue";
import { CtaBand } from "@/components/sections/cta-band";
import { Reveal } from "@/components/motion/reveal";
import { finishingSchool, tracks } from "@/lib/content/academy";
import { programmes } from "@/lib/content/programmes";
import { pageMetadata } from "@/lib/seo";
import { withSeoOverrides } from "@/lib/seo/page-metadata";

const metadata: Metadata = pageMetadata({
  title: "AI & Software Development Courses in Bengaluru | Cognicsa Academy",
  absolute: true,
  description:
    "Explore Cognicsa Academy programmes in Bengaluru: AI and machine learning courses, Python training, generative AI, software development training, the AI Finishing School and workshops.",
  path: "/academy/programmes",
});

export default function ProgrammesPage() {
  const [ai, sw] = tracks;
  return (
    <>
      <PageHero
        crumbs={[
          { name: "Academy", path: "/academy" },
          { name: "Programmes", path: "/academy/programmes" },
        ]}
        eyebrow="Cognicsa Academy · Programmes"
        title="Programmes built around real projects."
        intro="Choose a focused course, commit to the AI Finishing School, or bring a workshop to your institution. Every programme is practical, structured and outcome-driven."
        actions={
          <>
            <Button asChild size="lg">
              <Link href="#catalogue">
                Browse the catalogue <ArrowRight />
              </Link>
            </Button>
            <Button asChild size="lg" variant="secondary">
              <Link href="/academy#counselling">Book a Counselling Session</Link>
            </Button>
          </>
        }
      />

      <section className="container-x py-20 lg:py-24">
        <Reveal>
          <Link
            href="/academy/programmes/ai-finishing-school"
            className="group relative grid items-center gap-8 overflow-hidden rounded-[var(--radius-xl)] bg-navy-900 p-8 text-white sm:p-12 lg:grid-cols-[1.3fr_1fr]"
          >
            <div aria-hidden className="bg-grid-dark mask-radial absolute inset-0" />
            <div className="relative">
              <span className="rounded-full bg-sky/15 px-3 py-1 font-mono text-[0.6875rem] tracking-[0.12em] text-sky uppercase">Flagship · {finishingSchool.duration}</span>
              <h2 className="mt-6 font-display text-3xl font-semibold text-white sm:text-4xl">AI Finishing School</h2>
              <p className="mt-4 max-w-xl leading-relaxed text-white/65">
                Our most complete programme: programming foundations, applied AI, industry projects and career readiness in one structured journey.
              </p>
              <span className="mt-8 inline-flex items-center gap-2 font-semibold text-white">
                Explore the programme <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden />
              </span>
            </div>
            <ul className="relative grid gap-2.5 text-sm text-white/80">
              {finishingSchool.phases.map((p) => (
                <li key={p.phase} className="flex items-center gap-3 rounded-[var(--radius-md)] border border-white/10 bg-white/[0.04] px-4 py-3">
                  <span className="font-mono text-xs text-sky">{p.phase}</span>
                  {p.title}
                  <span className="ml-auto font-mono text-[0.6875rem] text-white/40">{p.weeks}</span>
                </li>
              ))}
            </ul>
          </Link>
        </Reveal>
      </section>

      <section className="container-x pb-12">
        <Reveal>
          <Link href="/academy/programmes/ar-vr-xr-spatial-computing" data-programme="ar-vr-xr" className="group grid items-center gap-6 rounded-[var(--radius-xl)] border border-line bg-[linear-gradient(120deg,#ffffff_0%,#eaf0ff_60%,#f1edff_100%)] p-8 transition-shadow hover:shadow-soft sm:p-10 lg:grid-cols-[1.4fr_1fr]">
            <div>
              <span className="rounded-full bg-royal-soft px-3 py-1 font-mono text-[0.6875rem] tracking-[0.12em] text-royal uppercase">New programme · 4–6 months</span>
              <h2 className="mt-5 font-display text-2xl font-semibold text-navy-900 sm:text-3xl">AR / VR / XR &amp; Spatial Computing</h2>
              <p className="mt-3 max-w-xl leading-relaxed text-muted">From 3D foundations to immersive experiences: AR, VR, WebXR with Babylon.js, 3D modelling, scanning and 3D printing, through practical projects.</p>
              <span className="mt-6 inline-flex items-center gap-2 font-semibold text-royal">Explore the programme <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden /></span>
            </div>
            <ul className="grid grid-cols-2 gap-2 text-sm text-navy-900">
              {["AR development", "VR development", "Babylon.js & WebXR", "3D modelling", "3D printing", "Industrial XR"].map((x) => <li key={x} className="rounded-[var(--radius-md)] border border-line bg-white/70 px-3 py-2">{x}</li>)}
            </ul>
          </Link>
        </Reveal>
      </section>

      <section aria-labelledby="programme-pages" className="container-x pb-20 lg:pb-24">
        <h2 id="programme-pages" className="font-display text-2xl font-semibold text-navy-900">Programmes and workshops</h2>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {programmes.map((p) => (
            <li key={p.slug}>
              <Link
                href={p.path}
                className="group flex h-full flex-col rounded-[var(--radius-lg)] border border-line bg-white p-6 transition-[border-color,box-shadow] hover:border-royal/30 hover:shadow-soft"
              >
                <span className="font-mono text-[0.6875rem] tracking-[0.12em] text-royal uppercase">{p.facts[0].value}</span>
                <span className="mt-3 font-display text-lg font-semibold text-navy-900">{p.metaTitle.split(" | ")[0].replace(/ in Bengaluru$/, "")}</span>
                <span className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted">{p.intro}</span>
                <span className="mt-auto inline-flex items-center gap-1.5 pt-5 text-sm font-semibold text-royal">
                  View syllabus <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section id="catalogue" className="scroll-mt-24 container-x pb-24 lg:pb-32">
        <SectionHeading eyebrow="Course catalogue" title="Focused courses." description="Durations are indicative. Batch schedules, fees and modes are confirmed during counselling." />
        <div className="mt-12">
          <CourseCatalogue />
        </div>
      </section>

      {[ai, sw].map((t, idx) => (
        <section key={t.id} id={t.id} className={idx === 0 ? "scroll-mt-24 bg-mist py-20 lg:py-24" : "scroll-mt-24 py-20 lg:py-24"}>
          <div className="container-x grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <SectionHeading eyebrow="Track" title={t.title} description={t.summary} />
            </div>
            <Reveal className="lg:col-span-6 lg:col-start-7">
              <h3 className="font-mono text-xs tracking-[0.12em] text-subtle uppercase">Topics covered</h3>
              <ul className="mt-5 grid gap-3 sm:grid-cols-2">
                {t.topics.map((x) => (
                  <li key={x} className="flex items-center gap-3 rounded-[var(--radius-md)] border border-line bg-white px-4 py-3.5 text-ink">
                    <Check className="size-4 text-royal" aria-hidden /> {x}
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>
        </section>
      ))}

      <CtaBand
        title="Not sure which programme fits?"
        text="A short counselling session will help you match your background and goals to the right programme."
        primary={{ label: "Book a Counselling Session", href: "/academy#counselling" }}
        secondary={{ label: "Workshops & training", href: "/academy/workshops" }}
      />
    </>
  );
}

// Applies SEO titles/descriptions approved in the admin panel (/admin/seo); unchanged when there are none.
export const generateMetadata = withSeoOverrides(metadata);
