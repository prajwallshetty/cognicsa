import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, Box, Brain, Check, Cpu, Factory, Glasses, Globe, Layers, Lightbulb, Printer, ScanLine, Smartphone, Sparkles } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Breadcrumbs } from "@/components/sections/breadcrumbs";
import { SectionHeading } from "@/components/sections/section-heading";
import { Faq } from "@/components/sections/faq";
import { EnquirySection } from "@/components/sections/enquiry-section";
import { Reveal } from "@/components/motion/reveal";
import { WhatsAppAside, WhatsAppCta } from "@/components/whatsapp/whatsapp-cta";
import { JsonLd, ORG_ID, absoluteUrl, pageMetadata, webPageLd } from "@/lib/seo";
import { site } from "@/lib/site";
import { cn } from "@/lib/utils";
import { LAB_GROUPS, STAGES, XR_PATH, confirmedLab, type DeepDiveKey, type XrContent } from "@/lib/content/xr-programme";
import { AudienceSelector } from "./audience-selector";
import { Curriculum } from "./curriculum";
import { TrackedCta } from "./tracked-cta";
import { XrHeroVisual } from "./hero-visual";

const CTX = "ar-vr-xr";
const diveIcon: Record<DeepDiveKey, typeof Box> = { ar: Smartphone, vr: Glasses, mr: Layers, webxr: Globe, modelling: Box, printing: Printer, ai: Brain, industrial: Factory };
const learnIcons = [Layers, Smartphone, Globe, ScanLine, Brain, Cpu];

export function xrMetadata(c: XrContent): Metadata {
  const m = pageMetadata({ title: c.metaTitle, description: c.metaDescription, path: XR_PATH, absolute: true });
  if (!c.ogImage) return m;
  const img = { url: c.ogImage, width: 1200, height: 630, alt: c.title };
  return { ...m, openGraph: { ...m.openGraph, images: [img] }, twitter: { ...m.twitter, images: [img.url] } };
}

const section = "py-20 lg:py-28";

/** CMS images: local media goes through next/image; an external https URL (allowed by the CMS) renders as a plain img. */
function CmsImage({ src, alt, size, className, priority }: { src: string; alt: string; size: number; className?: string; priority?: boolean }) {
  if (src.startsWith("/")) return <Image src={src} alt={alt} width={size} height={size} priority={priority} className={className} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} width={size} height={size} loading={priority ? "eager" : "lazy"} decoding="async" className={className} />;
}

/** Flagship Academy programme page. All text comes from the CMS-editable content model (see xr-programme.ts). */
export function XrProgrammePage({ c }: { c: XrContent }) {
  const dive = (k: DeepDiveKey) => c.deepDives.find((d) => d.key === k)!;
  const available = confirmedLab(c);
  const courseLd = {
    "@context": "https://schema.org",
    "@type": "Course",
    name: c.title.replace(/\s*\/\s*/g, " / "),
    description: c.metaDescription,
    url: absoluteUrl(XR_PATH),
    inLanguage: "en-IN",
    provider: { "@type": "EducationalOrganization", name: "Cognicsa Academy", url: `${site.url}/academy`, parentOrganization: { "@id": ORG_ID } },
    teaches: c.modules.map((m) => m.title),
    educationalLevel: "Beginner to advanced",
    syllabusSections: c.modules.map((m) => ({ "@type": "Syllabus", name: m.title, description: m.summary })),
    hasCourseInstance: { "@type": "CourseInstance", courseMode: ["Onsite", "Blended"], location: { "@type": "Place", name: "Cognicsa Academy", address: { "@type": "PostalAddress", addressLocality: "Bengaluru", addressCountry: "IN" } } },
  };

  return (
    <>
      <JsonLd data={courseLd} />
      <JsonLd data={webPageLd({ path: XR_PATH, name: c.h1, description: c.metaDescription })} />

      {/* 1 — Hero */}
      <section className="relative -mt-[4rem] overflow-hidden bg-[linear-gradient(180deg,#f7f9fd_0%,#eef2f8_100%)] pt-[4rem]" data-section="hero">
        <div aria-hidden className="absolute inset-0 bg-grid mask-radial" />
        <div className="container-x relative grid items-center gap-10 pt-12 pb-20 lg:grid-cols-12 lg:pt-16 lg:pb-28">
          <div className="lg:col-span-7">
            <div className="animate-fade-up"><Breadcrumbs items={[{ name: "Academy", path: "/academy" }, { name: "Programmes", path: "/academy/programmes" }, { name: c.title, path: XR_PATH }]} /></div>
            <p className="eyebrow mt-8 animate-fade-up">{c.eyebrow}</p>
            <h1 className="mt-4 animate-fade-up font-display text-base font-semibold tracking-tight text-royal sm:text-lg" style={{ animationDelay: "0.05s" }}>{c.h1}</h1>
            <p className="mt-4 animate-fade-up font-display text-[2.75rem] leading-[1.02] font-semibold tracking-[-0.04em] text-navy-900 uppercase sm:text-6xl lg:text-[4.75rem]" style={{ animationDelay: "0.1s" }}>
              {c.heroHeadline.split(" ").slice(0, -1).join(" ")}{" "}
              <span className="bg-gradient-to-r from-sky via-royal to-[#6d4cf0] bg-clip-text text-transparent">{c.heroHeadline.split(" ").slice(-1)}</span>
            </p>
            <p className="mt-6 max-w-2xl animate-fade-up text-lg leading-relaxed text-muted sm:text-xl" style={{ animationDelay: "0.2s" }}>{c.heroText}</p>
            <div className="mt-9 flex animate-fade-up flex-wrap gap-3" style={{ animationDelay: "0.3s" }}>
              <TrackedCta href="#curriculum" cta="explore_curriculum" placement="hero" pageContext={CTX} className={buttonVariants({ size: "lg" })}>{c.primaryCta} <ArrowRight /></TrackedCta>
              <TrackedCta href="#enquire" cta="enquire" placement="hero" pageContext={CTX} className={buttonVariants({ size: "lg", variant: "secondary" })}>{c.secondaryCta}</TrackedCta>
            </div>
            <p className="mt-8 font-mono text-xs tracking-[0.14em] text-subtle uppercase">{c.positioning}</p>
          </div>
          <div className="animate-fade-up lg:col-span-5" style={{ animationDelay: "0.2s" }}>
            {c.heroImage ? <CmsImage src={c.heroImage} alt={c.heroImageAlt} size={640} priority className="mx-auto w-full max-w-[26rem] rounded-[var(--radius-xl)] object-cover" /> : <XrHeroVisual />}
          </div>
        </div>
      </section>

      {/* 2 — Overview */}
      <section className={cn("container-x", section)} data-section="overview">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <SectionHeading eyebrow="Programme overview" title={c.overviewHeading} />
            <p className="mt-4 font-display text-xl text-navy-900">{c.title}: <span className="text-muted">{c.subtitle}</span></p>
          </div>
          <div className="lg:col-span-6 lg:pt-14">
            <p className="text-lg leading-relaxed text-ink">{c.overview}</p>
            <dl className="mt-8 grid gap-3 sm:grid-cols-2">
              <div className="rounded-[var(--radius-lg)] border border-line bg-white p-5"><dt className="font-mono text-[0.6875rem] tracking-[0.12em] text-subtle uppercase">Duration</dt><dd className="mt-1 font-medium text-navy-900">{c.duration}</dd></div>
              <div className="rounded-[var(--radius-lg)] border border-line bg-white p-5"><dt className="font-mono text-[0.6875rem] tracking-[0.12em] text-subtle uppercase">Structure</dt><dd className="mt-1 font-medium text-navy-900">{c.modules.length} modules · {c.pathways.length} pathways · capstone</dd></div>
            </dl>
          </div>
        </div>
      </section>

      {/* 3 — Who should join */}
      <section className={cn("bg-mist", section)} data-section="audiences">
        <div className="container-x">
          <SectionHeading eyebrow="Who should join" title="Three starting points, one programme." description="Choose the profile closest to yours to see what you will achieve and which modules matter most." />
          <AudienceSelector audiences={c.audiences} modules={c.modules.map((m) => m.title)} />
        </div>
      </section>

      {/* 4 — What you will learn */}
      <section className={cn("container-x", section)} data-section="learn">
        <SectionHeading eyebrow="What you will learn" title="Skills across the whole immersive stack." />
        <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {c.learn.map((l, i) => {
            const Icon = learnIcons[i % learnIcons.length];
            return (
              <Reveal as="li" key={l.title} delay={(i % 3) * 0.05} className="group rounded-[var(--radius-xl)] border border-line bg-white p-7 transition-all duration-300 hover:-translate-y-0.5 hover:border-royal/30 hover:shadow-soft">
                <span className="flex size-11 items-center justify-center rounded-[var(--radius-md)] bg-gradient-to-br from-sky-soft to-[#f1edff] text-royal"><Icon className="size-5" aria-hidden /></span>
                <h3 className="mt-5 font-display text-lg font-semibold text-navy-900">{l.title}</h3>
                <p className="mt-2 leading-relaxed text-muted">{l.text}</p>
              </Reveal>
            );
          })}
        </ul>
      </section>

      {/* 5 — Curriculum */}
      <section id="curriculum" className={cn("scroll-mt-24 bg-mist", section)} data-section="curriculum">
        <div className="container-x">
          <SectionHeading eyebrow="Curriculum" title="From foundations to capstone." description="Each module ends in a practical. You build depth step by step, then specialise in the areas that fit your goals." />
          <Curriculum modules={c.modules} stages={STAGES} />
          <p className="mt-6 text-sm text-muted">Module order and depth vary by pathway and batch. Dates and fees are shared during counselling.</p>
        </div>
      </section>

      {/* 6–13 — Topic deep dives */}
      <section className={cn("container-x", section)} data-section="topics">
        <SectionHeading eyebrow="Inside the programme" title="Eight areas you will work in." />
        <div className="mt-12 grid gap-4 md:grid-cols-2">
          {(["ar", "vr", "mr", "webxr", "modelling", "printing", "ai", "industrial"] as const).map((k, i) => {
            const d = dive(k);
            const Icon = diveIcon[k];
            const wide = k === "webxr";
            return (
              <Reveal as="article" key={k} delay={(i % 2) * 0.05} id={`topic-${k}`} data-topic={k} className={cn("scroll-mt-24 rounded-[var(--radius-xl)] border p-7 sm:p-8", wide ? "border-transparent bg-navy-950 text-white md:col-span-2" : "border-line bg-white")}>
                <div className="flex items-center gap-3">
                  <span className={cn("flex size-11 items-center justify-center rounded-[var(--radius-md)]", wide ? "bg-white/10 text-sky" : "bg-royal-soft text-royal")}><Icon className="size-5" aria-hidden /></span>
                  <h3 className={cn("font-display text-xl font-semibold", wide ? "text-white" : "text-navy-900")}>{d.heading}</h3>
                </div>
                <p className={cn("mt-4 leading-relaxed", wide ? "max-w-3xl text-white/70" : "text-muted")}>{d.intro}</p>
                <ul className={cn("mt-5 grid gap-2.5", wide && "sm:grid-cols-2")}>
                  {d.points.map((p) => <li key={p} className={cn("flex items-start gap-2.5", wide ? "text-white/90" : "text-ink")}><Check className={cn("mt-1 size-4 shrink-0", wide ? "text-sky" : "text-royal")} aria-hidden /> {p}</li>)}
                </ul>
                {d.note && <p className={cn("mt-5 text-sm", wide ? "text-white/55" : "text-subtle")}>{d.note}</p>}
              </Reveal>
            );
          })}
        </div>
      </section>

      {/* 14 — Projects */}
      <section className={cn("bg-mist", section)} data-section="projects">
        <div className="container-x">
          <SectionHeading eyebrow="Capstone projects" title="Build something you can demonstrate." description="Examples of projects learners can propose and build. They are learning projects, not Cognicsa products." />
          <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {c.projects.map((p, i) => (
              <Reveal as="li" key={p.title} delay={(i % 5) * 0.04} className="flex flex-col rounded-[var(--radius-lg)] border border-line bg-white p-6">
                <span className="font-mono text-xs text-royal">Example {String(i + 1).padStart(2, "0")}</span>
                <h3 className="mt-3 font-display text-base font-semibold text-navy-900">{p.title}</h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">{p.summary}</p>
                {p.skills && <p className="mt-4 text-xs text-subtle">{p.skills}</p>}
              </Reveal>
            ))}
          </ul>
        </div>
      </section>

      {/* 15 — Lab */}
      <section className={cn("container-x", section)} data-section="lab">
        <SectionHeading eyebrow="Lab" title="Build in our XR & Digital Fabrication Lab" description={c.labIntro} />
        <div className="mt-12 grid gap-4 lg:grid-cols-3">
          {LAB_GROUPS.map((g) => {
            const items = c.lab.filter((x) => x.group === g);
            if (!items.length) return null;
            return (
              <div key={g} className="rounded-[var(--radius-xl)] border border-line bg-white p-7">
                <h3 className="font-display text-lg font-semibold text-navy-900">{g}</h3>
                <ul className="mt-5 divide-y divide-line">
                  {items.map((x) => (
                    <li key={x.name} className="flex items-start justify-between gap-3 py-3" data-lab-status={x.status}>
                      <span>
                        <span className="block font-medium text-navy-900">{x.name}</span>
                        <span className="block text-sm text-muted">{x.detail}{x.mode !== "Hands-on" ? ` · ${x.mode.toLowerCase()}` : ""}</span>
                      </span>
                      <span className={cn("shrink-0 rounded-full px-2.5 py-0.5 text-xs", x.status === "Available" ? "bg-[#e9f7f0] text-success" : "bg-cloud text-muted")}>{x.status === "Available" ? "Available" : x.status === "Planned" ? "Planned" : "Being confirmed"}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
        <p className="mt-6 text-sm text-muted">{available.some((x) => x.group !== "Software") ? "Equipment marked available is confirmed for current batches." : "Hardware for the lab is being confirmed. Ask us for the current equipment list for your batch."}</p>
      </section>

      {/* 16 — Methodology + learning format */}
      <section className={cn("bg-navy-950 text-white", section)} data-section="methodology">
        <div className="container-x">
          <p className="eyebrow text-sky">How you learn</p>
          <h2 className="mt-4 max-w-3xl font-display text-3xl font-semibold tracking-tight sm:text-5xl">Learn it, build it, review it, demonstrate it.</h2>
          <ol className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {c.methodology.map((m, i) => (
              <li key={m.title} className="rounded-[var(--radius-lg)] border border-white/10 bg-white/[0.04] p-6">
                <span className="font-mono text-xs text-sky">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="mt-3 font-display text-lg font-semibold">{m.title}</h3>
                <p className="mt-2 text-white/65">{m.text}</p>
              </li>
            ))}
          </ol>
          <div className="mt-14 grid gap-4 lg:grid-cols-3">
            {c.pathways.map((p) => (
              <div key={p.name} className="rounded-[var(--radius-xl)] bg-gradient-to-br from-white/[0.08] to-white/[0.02] p-7 ring-1 ring-white/10" data-pathway={p.name}>
                <p className="font-mono text-xs tracking-[0.12em] text-sky uppercase">{p.duration}</p>
                <h3 className="mt-2 font-display text-xl font-semibold">{p.name} pathway</h3>
                <p className="mt-3 text-white/65">{p.summary}</p>
              </div>
            ))}
          </div>
          <ul className="mt-10 flex flex-wrap gap-2">
            {c.format.map((f) => <li key={f} className="rounded-full border border-white/15 px-4 py-1.5 text-sm text-white/80">{f}</li>)}
          </ul>
        </div>
      </section>

      {/* 17 — Careers */}
      <section className={cn("container-x", section)} data-section="careers">
        <SectionHeading eyebrow="Career paths" title="Where these skills are used." description="Roles that draw on the skills in this programme. Outcomes depend on each learner's work; we do not promise placements." />
        <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {c.careers.map((r) => (
            <li key={r.role} className="rounded-[var(--radius-lg)] border border-line p-6">
              <h3 className="font-display text-lg font-semibold text-navy-900">{r.role}</h3>
              <p className="mt-2 text-muted">{r.text}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* 18 — Startup pathway */}
      <section className={cn("bg-mist", section)} data-section="startup">
        <div className="container-x grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <SectionHeading eyebrow="For founders" title={c.startupHeading} description={c.startupText} />
            <TrackedCta href="#enquire" cta="startup_enquire" placement="startup" pageContext={CTX} className={cn(buttonVariants({ size: "lg" }), "mt-8")}>Talk to us about your idea <ArrowRight /></TrackedCta>
          </div>
          <ul className="grid gap-3 lg:col-span-6 lg:pt-14">
            {c.startupPoints.map((p) => <li key={p} className="flex items-start gap-3 rounded-[var(--radius-lg)] border border-line bg-white p-5 text-ink"><Lightbulb className="mt-0.5 size-5 shrink-0 text-[#6d4cf0]" aria-hidden /> {p}</li>)}
          </ul>
        </div>
      </section>

      {/* 19 — Faculty: only real profiles an editor approved in the CMS */}
      {c.faculty.length > 0 && (
        <section className={cn("container-x", section)} data-section="faculty">
          <SectionHeading eyebrow="Faculty" title="Learn from practitioners." />
          <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {c.faculty.map((f) => (
              <li key={f.name} className="rounded-[var(--radius-lg)] border border-line p-6">
                {f.image && <CmsImage src={f.image} alt={f.name} size={96} className="size-20 rounded-full object-cover" />}
                <h3 className="mt-4 font-display text-lg font-semibold text-navy-900">{f.name}</h3>
                <p className="text-sm text-royal">{f.role}</p>
                <p className="mt-3 text-muted">{f.bio}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 20 — FAQ */}
      <Faq items={c.faqs} />

      <nav aria-label="Related programmes" className="container-x pb-16">
        <h2 className="font-mono text-xs tracking-[0.12em] text-subtle uppercase">Related programmes</h2>
        <ul className="mt-5 flex flex-wrap gap-2.5">
          {c.links.map((r) => (
            <li key={r.href}><Link href={r.href} className="inline-flex items-center gap-1.5 rounded-full border border-line px-4 py-2 text-sm font-medium text-navy-900 transition-colors hover:border-royal/40 hover:text-royal">{r.label} <ArrowRight className="size-3.5" aria-hidden /></Link></li>
          ))}
        </ul>
      </nav>

      {/* 21 — Enquiry (existing lead system) */}
      <EnquirySection id="enquire" kind="xr" pageContext={CTX} eyebrow="Enquire" title="Start with a conversation." description="Share a few details and the Academy team will help you choose a pathway, and share the syllabus, upcoming dates and fees." aside={<WhatsAppAside context="academy" label="Ask about AR / VR / XR on WhatsApp" />} />

      {/* 22 — Final CTA */}
      <section className="relative overflow-hidden bg-navy-950 py-20 text-white lg:py-24" data-section="final-cta">
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(10,157,252,0.25),transparent_45%),radial-gradient(circle_at_85%_80%,rgba(109,76,240,0.25),transparent_45%)]" />
        <div className="container-x relative flex flex-col items-start gap-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <Sparkles className="size-6 text-sky" aria-hidden />
            <h2 className="mt-4 font-display text-3xl font-semibold tracking-tight sm:text-5xl">{c.finalHeading}</h2>
            <p className="mt-4 text-lg text-white/65">{c.finalText}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <TrackedCta href="#enquire" cta="enquire" placement="final" pageContext={CTX} className={cn(buttonVariants({ size: "lg" }), "bg-white text-navy-950 hover:bg-white/90")}>{c.secondaryCta} <ArrowRight /></TrackedCta>
            <WhatsAppCta context="academy" label="Chat on WhatsApp" placement="final-cta" />
          </div>
        </div>
      </section>
    </>
  );
}
