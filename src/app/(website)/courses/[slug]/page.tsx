import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, BadgeCheck, CalendarDays, Clock, IndianRupee, MapPin, Signal } from "lucide-react";
import { courses, getCourse } from "@/lib/academy/content/courses";
import { faculty } from "@/lib/academy/content/people";
import { allPosts } from "@/lib/academy/content/blog";
import { approvedLinks } from "@/lib/academy/content/live";
import Link2 from "next/link";
import { JsonLd, seoMetadata } from "@/lib/academy/seo";
import { absoluteUrl, site, whatsappLink } from "@/lib/academy/site";
import { PageHero } from "@/components/website/sections/page-hero";
import { Faq } from "@/components/sections/faq";
import { CtaBand } from "@/components/website/sections/cta-band";
import { CourseCard } from "@/components/website/sections/course-card";
import { EnquiryPanel } from "@/components/website/sections/enquiry-panel";
import { WhatsAppLink } from "@/components/website/layout/whatsapp-button";
import { Button } from "@/components/website/ui/button";
import { Card } from "@/components/website/sections/blog-card";

export function generateStaticParams() {
  return courses.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/courses/[slug]">) {
  const { slug } = await params;
  const c = getCourse(slug);
  if (!c) return {};
  return seoMetadata({ title: c.metaTitle, description: c.metaDescription, path: `/courses/${c.slug}` });
}

function H2({ id, children }: { id: string; children: React.ReactNode }) {
  return <h2 id={id} className="scroll-mt-24 font-display text-2xl font-semibold tracking-tight sm:text-3xl">{children}</h2>;
}

export default async function CoursePage({ params }: PageProps<"/courses/[slug]">) {
  const { slug } = await params;
  const c = getCourse(slug);
  if (!c) notFound();
  const wa = whatsappLink(c.waMessage);
  const related = c.related.map((s) => getCourse(s)!).filter(Boolean);
  const posts = await allPosts();
  const reading = await approvedLinks(`/courses/${c.slug}`);
  const articles = posts.filter((p) => p.courseSlug === c.slug).slice(0, 3);
  const nav = [["overview", "Overview"], ["audience", "Who it's for"], ["syllabus", "Syllabus"], ["weekly", "Weekly outcomes"], ["projects", "Projects"], ["assessment", "Assessment"], ["faculty", "Faculty"], ["careers", "Careers"], ["fees", "Fees & batches"], ["faq", "FAQ"]];

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Course",
          name: c.name,
          description: c.metaDescription,
          url: absoluteUrl(`/courses/${c.slug}`),
          provider: { "@type": "EducationalOrganization", "@id": absoluteUrl("/#organization"), name: site.name, url: site.url },
          educationalLevel: c.level,
          timeRequired: c.durationIso,
          inLanguage: "en",
          teaches: c.syllabus.flatMap((s) => s.topics).slice(0, 12),
          ...(c.batches.length
            ? { hasCourseInstance: c.batches.map((b) => ({ "@type": "CourseInstance", courseMode: b.mode, startDate: b.start, courseSchedule: { "@type": "Schedule", description: b.schedule } })) }
            : {}),
        }}
      />
      <PageHero crumbs={[{ name: "Courses", path: "/courses" }, { name: c.name, path: `/courses/${c.slug}` }]} eyebrow={`${c.duration} · ${c.level}`} title={c.h1} lead={c.lead}>
        <Button asChild size="lg"><Link href={`/courses/${c.slug}#register`}>Register interest <ArrowRight className="transition-transform group-hover/btn:translate-x-0.5" /></Link></Button>
        {wa && <WhatsAppLink href={wa} source={`course_${c.slug}`} className="h-13 px-7">WhatsApp enquiry</WhatsAppLink>}
      </PageHero>

      <div className="container-x grid gap-12 py-14 lg:grid-cols-12 lg:py-20">
        <aside className="lg:col-span-3">
          <nav aria-label="On this page" className="lg:sticky lg:top-24">
            <p className="eyebrow">On this page</p>
            <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm lg:block lg:space-y-2">
              {nav.map(([id, label]) => (<li key={id}><a href={`#${id}`} className="text-muted hover:text-royal">{label}</a></li>))}
            </ul>
          </nav>
        </aside>

        <div className="space-y-16 lg:col-span-9">
          <dl className="grid grid-cols-2 gap-4 rounded-[var(--radius-lg)] border border-line bg-mist p-6 sm:grid-cols-4">
            {[[Clock, "Duration", c.duration], [Signal, "Level", c.level], [MapPin, "Mode", c.mode], [IndianRupee, "Fees", c.fees ?? "Shared during counselling"]].map(([Icon, k, v]) => {
              const I = Icon as typeof Clock;
              return (<div key={k as string}><dt className="flex items-center gap-1.5 text-xs text-muted"><I className="size-3.5" aria-hidden />{k as string}</dt><dd className="mt-1 text-sm font-semibold text-navy-900">{v as string}</dd></div>);
            })}
          </dl>

          <section aria-labelledby="overview" className="space-y-4">
            <H2 id="overview">Overview</H2>
            {c.overview.map((p) => (<p key={p.slice(0, 20)} className="leading-relaxed text-muted">{p}</p>))}
          </section>

          <section aria-labelledby="audience" className="space-y-4">
            <H2 id="audience">Who this course is for</H2>
            <ul className="grid gap-3 sm:grid-cols-2">{c.audience.map((a) => (<li key={a} className="flex gap-3 rounded-[var(--radius-md)] border border-line p-4 text-sm"><BadgeCheck className="mt-0.5 size-4 shrink-0 text-royal" aria-hidden />{a}</li>))}</ul>
            <h3 className="pt-2 font-display text-lg font-semibold">Eligibility</h3>
            <p className="leading-relaxed text-muted">{c.eligibility}</p>
          </section>

          <section aria-labelledby="syllabus" className="space-y-5">
            <H2 id="syllabus">Detailed syllabus</H2>
            <div className="grid gap-4 sm:grid-cols-2">
              {c.syllabus.map((s) => (
                <div key={s.title} className="rounded-[var(--radius-lg)] border border-line p-6">
                  <h3 className="font-display text-lg font-semibold">{s.title}</h3>
                  <ul className="mt-3 space-y-1.5 text-sm text-muted">{s.topics.map((t) => <li key={t} className="flex gap-2"><span className="mt-2 size-1 shrink-0 rounded-full bg-royal" aria-hidden />{t}</li>)}</ul>
                </div>
              ))}
            </div>
            <p className="text-sm text-subtle"><strong className="font-semibold text-muted">Tools:</strong> {c.tools.join(", ")}.</p>
          </section>

          <section aria-labelledby="weekly" className="space-y-5">
            <H2 id="weekly">Weekly learning outcomes</H2>
            <ol className="divide-y divide-line rounded-[var(--radius-lg)] border border-line">
              {c.weeks.map((w) => (
                <li key={w.w} className="grid gap-1 p-5 sm:grid-cols-[8rem_1fr] sm:gap-6">
                  <span className="font-mono text-sm text-royal">{w.w}</span>
                  <div><h3 className="font-semibold text-navy-900">{w.title}</h3><p className="mt-1 text-sm text-muted">By the end: {w.outcome.charAt(0).toLowerCase() + w.outcome.slice(1)}</p></div>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="projects" className="space-y-5">
            <H2 id="projects">Projects you will build</H2>
            <ul className="grid gap-4 sm:grid-cols-3">{c.projects.map((p) => (<li key={p.title} className="rounded-[var(--radius-lg)] bg-navy-900 p-6 text-white"><h3 className="font-display text-lg font-semibold text-white">{p.title}</h3><p className="mt-2 text-sm leading-relaxed text-white/65">{p.text}</p></li>))}</ul>
          </section>

          <section aria-labelledby="assessment" className="space-y-4">
            <H2 id="assessment">Assessment</H2>
            <ul className="space-y-2 text-muted">{c.assessment.map((a) => <li key={a} className="flex gap-3"><span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-royal" aria-hidden />{a}</li>)}</ul>
          </section>

          <section aria-labelledby="faculty" className="space-y-4">
            <H2 id="faculty">Faculty</H2>
            <p className="leading-relaxed text-muted">{faculty.length ? "Your batch is taught and reviewed by the faculty below." : "Faculty for each batch are confirmed when the batch opens. Ask our counsellors who will teach your batch and what their background is."} <Link href="/faculty" className="font-semibold text-royal hover:text-cobalt">About our faculty</Link></p>
          </section>

          <section aria-labelledby="careers" className="space-y-4">
            <H2 id="careers">Career pathways</H2>
            <ul className="space-y-2 text-muted">{c.careers.map((a) => <li key={a} className="flex gap-3"><span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-sky" aria-hidden />{a}</li>)}</ul>
            <p className="text-sm text-subtle">These are pathways the skills support, not promises of placement, roles or salary.</p>
          </section>

          <section aria-labelledby="fees" className="space-y-4">
            <H2 id="fees">Fees and batch details</H2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-[var(--radius-lg)] border border-line p-6"><p className="flex items-center gap-2 text-sm text-muted"><IndianRupee className="size-4" aria-hidden />Fees</p><p className="mt-2 font-semibold text-navy-900">{c.fees ?? "Shared in writing during counselling"}</p></div>
              <div className="rounded-[var(--radius-lg)] border border-line p-6"><p className="flex items-center gap-2 text-sm text-muted"><CalendarDays className="size-4" aria-hidden />Upcoming batches</p>
                {c.batches.length ? <ul className="mt-2 space-y-1 text-sm">{c.batches.map((b) => <li key={b.start}><strong>{b.start}</strong> · {b.schedule} · {b.mode}</li>)}</ul> : <p className="mt-2 font-semibold text-navy-900">Dates are shared during counselling</p>}</div>
            </div>
            <p className="text-sm text-muted">We do not publish fees or dates that may be out of date. Request counselling to receive current details in writing.</p>
          </section>
        </div>
      </div>

      <Faq items={c.faqs} />
      <EnquiryPanel id="register" kind="counselling" title={`Register interest in ${c.name}`} text="Leave your number and we will call back with fees, batch dates and eligibility. No payment is taken through this form." defaults={{ course: c.name }} source={`course_${c.slug}`} />

      {articles.length > 0 && (
        <section className="container-x pb-16"><h2 className="font-display text-2xl font-semibold">Read before you decide</h2><ul className="mt-6 grid gap-5 md:grid-cols-3">{articles.map((p) => <li key={p.slug}><Card post={p} /></li>)}</ul></section>
      )}
      {reading.length > 0 && (
        <section className="container-x pb-12"><h2 className="font-display text-2xl font-semibold">Related reading</h2><ul className="mt-4 space-y-2">{reading.map((l) => <li key={l.toPath}><Link2 href={l.toPath} className="font-semibold text-royal hover:text-cobalt">{l.anchor}</Link2></li>)}</ul></section>
      )}
      <section className="container-x pb-8"><h2 className="font-display text-2xl font-semibold">Related courses</h2><ul className="mt-6 grid gap-5 md:grid-cols-3">{related.map((r) => <li key={r.slug}><CourseCard course={r} /></li>)}</ul></section>
      <CtaBand wa={c.waMessage} source={`course_${c.slug}_cta`} />
    </>
  );
}
