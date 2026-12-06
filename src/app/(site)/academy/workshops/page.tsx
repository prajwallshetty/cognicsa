import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, CalendarDays, Clock, MapPin, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHero } from "@/components/sections/page-hero";
import { SectionHeading } from "@/components/sections/section-heading";
import { EnquirySection } from "@/components/sections/enquiry-section";
import { Reveal } from "@/components/motion/reveal";
import { SpotlightCard } from "@/components/motion/spotlight-card";
import { scheduledWorkshops, workshopFormats } from "@/lib/content/academy";
import { pageMetadata } from "@/lib/seo";
import { WhatsAppAside } from "@/components/whatsapp/whatsapp-cta";
import { withSeoOverrides } from "@/lib/seo/page-metadata";

const detailPages: Record<string, string> = {
  "Two-Day AI Workshop": "/academy/workshops/two-day-ai-workshop",
  "College Technical Workshops": "/academy/workshops/college-workshops",
};

const metadata: Metadata = pageMetadata({
  title: "AI Workshops for Students, Colleges & Teams | Cognicsa Academy",
  absolute: true,
  description:
    "Two-day AI workshops for students, college technical workshops, corporate technology training, practical bootcamps and custom learning programmes from Cognicsa Academy, Bengaluru.",
  path: "/academy/workshops",
});

const fmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

export default function WorkshopsPage() {
  const upcoming = [...scheduledWorkshops].sort((a, b) => a.date.localeCompare(b.date));
  return (
    <>
      <PageHero
        crumbs={[
          { name: "Academy", path: "/academy" },
          { name: "Workshops", path: "/academy/workshops" },
        ]}
        eyebrow="Cognicsa Academy · Workshops"
        title="Workshops and training that end in working results."
        intro="Hands-on sessions for colleges, students and corporate teams — every participant builds something real, guided by practising engineers."
        actions={
          <>
            <Button asChild size="lg">
              <Link href="#request">
                Request a workshop <ArrowRight />
              </Link>
            </Button>
            <Button asChild size="lg" variant="secondary">
              <Link href="#calendar">Workshop calendar</Link>
            </Button>
          </>
        }
      />

      <section className="container-x py-24 lg:py-32">
        <SectionHeading eyebrow="Formats" title="Choose the format that fits." />
        <ul className="mt-14 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {workshopFormats.map((w, i) => (
            <Reveal as="li" key={w.title} delay={(i % 3) * 0.06} className={i === 0 ? "md:col-span-2 lg:col-span-1" : undefined}>
              <SpotlightCard className="flex h-full flex-col rounded-[var(--radius-lg)] border border-line bg-white p-7">
                <span className="font-mono text-xs text-royal">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="mt-5 font-display text-xl font-semibold">{w.title}</h3>
                <p className="mt-3 leading-relaxed text-muted">{w.summary}</p>
                {detailPages[w.title] && (
                  <Link href={detailPages[w.title]} className="mt-4 inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-royal hover:text-cobalt">
                    View details <ArrowRight className="size-4" aria-hidden />
                  </Link>
                )}
                <dl className="mt-auto space-y-2 border-t border-line pt-5 text-sm">
                  <div className="flex items-center gap-2.5 pt-5 text-ink">
                    <dt className="sr-only">Duration</dt>
                    <Clock className="size-4 text-royal" aria-hidden />
                    <dd>{w.duration}</dd>
                  </div>
                  <div className="flex items-center gap-2.5 text-ink">
                    <dt className="sr-only">Audience</dt>
                    <Users className="size-4 text-royal" aria-hidden />
                    <dd>{w.audience}</dd>
                  </div>
                </dl>
              </SpotlightCard>
            </Reveal>
          ))}
        </ul>
      </section>

      <section id="calendar" className="scroll-mt-24 relative overflow-hidden bg-navy-900 py-24 text-white lg:py-32">
        <div aria-hidden className="bg-grid-dark mask-radial absolute inset-0" />
        <div className="container-x relative">
          <SectionHeading tone="dark" eyebrow="Workshop calendar" title="Public sessions." />
          <div className="mt-12">
            {upcoming.length > 0 ? (
              <ul className="divide-y divide-white/10 border-y border-white/10">
                {upcoming.map((w) => (
                  <li key={w.title + w.date} className="grid items-center gap-4 py-6 sm:grid-cols-[10rem_1fr_auto]">
                    <span className="flex items-center gap-2 font-mono text-sm text-sky">
                      <CalendarDays className="size-4" aria-hidden />
                      <time dateTime={w.date}>{fmt.format(new Date(`${w.date}T00:00:00+05:30`))}</time>
                    </span>
                    <span>
                      <span className="block font-display text-lg font-semibold text-white">{w.title}</span>
                      <span className="flex items-center gap-2 text-sm text-white/55">
                        <MapPin className="size-3.5" aria-hidden /> {w.location} · {w.mode}
                      </span>
                    </span>
                    <Button asChild variant="outlineLight" size="sm">
                      <Link href={w.registerHref ?? "#request"}>Register</Link>
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="grid items-center gap-8 rounded-[var(--radius-xl)] border border-white/10 bg-white/[0.03] p-8 sm:p-10 lg:grid-cols-[auto_1fr_auto]">
                <span className="flex size-14 items-center justify-center rounded-[var(--radius-md)] bg-sky/15 text-sky">
                  <CalendarDays className="size-6" aria-hidden />
                </span>
                <div>
                  <p className="font-display text-xl font-semibold text-white">No public sessions are scheduled at the moment.</p>
                  <p className="mt-2 leading-relaxed text-white/60">
                    Workshops are currently arranged on request for colleges and organisations. Tell us your preferred dates and we will plan a session.
                  </p>
                </div>
                <Button asChild variant="light">
                  <Link href="#request">
                    Request a session <ArrowRight />
                  </Link>
                </Button>
              </div>
            )}
          </div>
        </div>
      </section>

      <EnquirySection
        id="request"
        kind="general"
        eyebrow="Request a workshop"
        title="Bring a workshop to your institution or team."
        description="Share the audience, preferred format, dates and goals. We will respond with a proposed agenda."
        defaults={{ enquiryType: "Academy & training" }}
        aside={<WhatsAppAside context="academy" label="Enquire About Workshops" />}
      />
    </>
  );
}

// Applies SEO titles/descriptions approved in the admin panel (/admin/seo); unchanged when there are none.
export const generateMetadata = withSeoOverrides(metadata);
