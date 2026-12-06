import Link from "next/link";
import { ArrowRight, BrainCircuit, Code2, GitPullRequest, Layers, Presentation, Rocket, Users } from "lucide-react";
import { courses, getCourse, featuredOrder } from "@/lib/academy/content/courses";
import { homeFaqs } from "@/lib/academy/content/faqs";
import { faculty, studentProjects, testimonials } from "@/lib/academy/content/people";
import { allPosts } from "@/lib/academy/content/blog";
import { seoMetadata } from "@/lib/academy/seo";
import { site, whatsappLink } from "@/lib/academy/site";
import { Button } from "@/components/website/ui/button";
import { SectionHeading } from "@/components/sections/section-heading";
import { CourseCard } from "@/components/website/sections/course-card";
import { Faq } from "@/components/sections/faq";
import { EnquiryPanel } from "@/components/website/sections/enquiry-panel";
import { WhatsAppLink } from "@/components/website/layout/whatsapp-button";
import { AcademyLab } from "@/components/website/visuals/academy-lab";
import { Reveal } from "@/components/motion/reveal";
import { Card } from "@/components/website/sections/blog-card";

export async function generateMetadata() {
  return seoMetadata({
  title: "Cognicsa Academy — AI Course in Bengaluru | AI, ML & Software Training",
  description: "Practical AI, machine learning, generative AI, Python and software courses in Bengaluru. Project-based learning, workshops and free counselling.",
  path: "/",
});
}

const pillars = [
  { icon: Rocket, title: "Project-based", text: "Every week ends with something built, reviewed and documented — not just watched." },
  { icon: Layers, title: "Fundamentals first", text: "Python, data and software practice before advanced AI, so the advanced material makes sense." },
  { icon: GitPullRequest, title: "Engineering practice", text: "Git, code review, testing and team delivery, the way technology teams work." },
  { icon: Users, title: "Honest guidance", text: "Clear eligibility, transparent enquiry process and no placement promises." },
];

export default async function HomePage() {
  const posts = await allPosts();
  const featured = featuredOrder.map((s) => getCourse(s)!);
  const finishing = getCourse("ai-finishing-school")!;
  const fourWeek = getCourse("four-week-ai-training")!;
  const genai = getCourse("generative-ai")!;
  const wa = whatsappLink("Hi Cognicsa Academy, I'd like counselling about your AI courses in Bengaluru.");

  return (
    <>
      {/* Hero */}
      <section className="relative isolate overflow-hidden bg-mist">
        <div aria-hidden className="bg-grid mask-radial absolute inset-0 -z-10 opacity-60" />
        <div className="container-x grid items-center gap-14 py-12 sm:py-16 lg:grid-cols-12 lg:py-24">
          <div className="lg:col-span-6">
            <p className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-4 py-1.5 text-sm text-muted">
              <span className="size-1.5 rounded-full bg-royal" aria-hidden /> AI &amp; software training · {site.city}, India
            </p>
            <h1 className="mt-6 font-display text-[2.375rem] leading-[1.06] font-semibold tracking-[-0.035em] sm:text-5xl lg:text-[3.375rem]">
              Learn AI. Build Technology. <span className="text-gradient">Become Industry Ready.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted">
              Cognicsa Academy teaches AI, machine learning, generative AI, Python and software development in {site.city} through real projects — for students, graduates and professionals across India.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Button asChild size="lg"><Link href="/courses">Explore courses <ArrowRight className="transition-transform group-hover/btn:translate-x-0.5" /></Link></Button>
              <Button asChild size="lg" variant="secondary"><Link href="/admissions#apply">Apply / Enquire</Link></Button>
              {wa && <WhatsAppLink href={wa} source="home_hero" className="h-13 px-7">WhatsApp us</WhatsAppLink>}
            </div>
            <ul className="mt-10 grid max-w-xl grid-cols-2 gap-x-6 gap-y-3 text-sm text-muted">
              {["Project-based learning", "Beginner-friendly paths", "Classroom, online & hybrid options", "Counselling before you enrol"].map((t) => (
                <li key={t} className="flex items-center gap-2"><span className="size-1.5 rounded-full bg-sky" aria-hidden />{t}</li>
              ))}
            </ul>
          </div>
          <div className="lg:col-span-6 lg:pb-12"><AcademyLab /></div>
        </div>
      </section>

      {/* Featured programmes */}
      <section className="container-x py-20 lg:py-28">
        <SectionHeading eyebrow="Featured AI programmes" title="Choose the path that fits where you are" description="From a four-week introduction to a six-month finishing school. Every programme lists eligibility, a detailed syllabus, weekly outcomes and projects." />
        <ul className="mt-14 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {featured.map((c, i) => (
            <Reveal as="li" key={c.slug} delay={(i % 3) * 0.06} className="min-w-0"><CourseCard course={c} featured={c.slug === "ai-finishing-school"} /></Reveal>
          ))}
        </ul>
      </section>

      {/* Finishing school */}
      <section className="bg-navy-900 py-20 text-white lg:py-28">
        <div className="container-x grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <SectionHeading tone="dark" eyebrow="Six-month AI Finishing School" title="From degree to a portfolio of real work" description={finishing.overview[0]} />
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild variant="light" size="lg"><Link href="/courses/ai-finishing-school">View the programme <ArrowRight /></Link></Button>
            </div>
          </div>
          <ol className="grid gap-3 lg:col-span-7">
            {finishing.syllabus.map((s, i) => (
              <li key={s.title} className="flex gap-5 rounded-[var(--radius-lg)] border border-white/10 bg-white/[0.04] p-5">
                <span className="font-mono text-sm text-sky">{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <h3 className="font-display text-lg font-semibold text-white">{s.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-white/60">{s.topics.join(" · ")}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Four-week + GenAI + Python/software */}
      <section className="container-x py-20 lg:py-28">
        <SectionHeading eyebrow="Short, focused programmes" title="Start with AI in four weeks, or go deeper" />
        <div className="mt-14 grid gap-5 lg:grid-cols-12">
          <article className="rounded-[var(--radius-lg)] border border-line bg-mist p-8 lg:col-span-5">
            <BrainCircuit className="size-7 text-royal" aria-hidden />
            <h3 className="mt-5 font-display text-2xl font-semibold">Four-week AI training</h3>
            <p className="mt-3 leading-relaxed text-muted">{fourWeek.lead}</p>
            <ol className="mt-6 space-y-2 text-sm text-ink">
              {fourWeek.weeks.map((w) => (<li key={w.w}><span className="font-mono text-royal">{w.w}</span> — {w.title}</li>))}
            </ol>
            <Link href={`/courses/${fourWeek.slug}`} className="mt-7 inline-flex items-center gap-2 font-semibold text-royal hover:text-cobalt">View programme <ArrowRight className="size-4" /></Link>
          </article>
          <article className="rounded-[var(--radius-lg)] border border-line bg-mist p-8 lg:col-span-4">
            <Presentation className="size-7 text-royal" aria-hidden />
            <h3 className="mt-5 font-display text-2xl font-semibold">Generative AI</h3>
            <p className="mt-3 leading-relaxed text-muted">{genai.lead}</p>
            <ul className="mt-6 space-y-2 text-sm text-ink">
              {["LLM fundamentals and prompting", "Embeddings and retrieval (RAG)", "Agents and tool use", "Evaluation and safety"].map((t) => <li key={t} className="flex gap-2"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-sky" aria-hidden />{t}</li>)}
            </ul>
            <Link href={`/courses/${genai.slug}`} className="mt-7 inline-flex items-center gap-2 font-semibold text-royal hover:text-cobalt">View programme <ArrowRight className="size-4" /></Link>
          </article>
          <article className="rounded-[var(--radius-lg)] border border-line bg-mist p-8 lg:col-span-3">
            <Code2 className="size-7 text-royal" aria-hidden />
            <h3 className="mt-5 font-display text-2xl font-semibold">Python &amp; software development</h3>
            <p className="mt-3 leading-relaxed text-muted">Strong foundations for AI and software careers.</p>
            <ul className="mt-6 space-y-2 text-sm">
              <li><Link href="/courses/python-programming" className="font-semibold text-royal hover:text-cobalt">Python Programming →</Link></li>
              <li><Link href="/courses/software-development" className="font-semibold text-royal hover:text-cobalt">Full-stack Development →</Link></li>
            </ul>
          </article>
        </div>
      </section>

      {/* Project-based learning */}
      <section className="border-y border-line bg-mist py-20 lg:py-28">
        <div className="container-x">
          <SectionHeading eyebrow="Project-based learning" title="Built around what you make" description="Hiring teams look for evidence of skill. Every Cognicsa Academy programme is organised around projects you build, document and present." />
          <ul className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {pillars.map((p) => (
              <li key={p.title} className="rounded-[var(--radius-lg)] border border-line bg-white p-6">
                <p.icon className="size-6 text-royal" aria-hidden />
                <h3 className="mt-4 font-display text-lg font-semibold">{p.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{p.text}</p>
              </li>
            ))}
          </ul>
          <div className="mt-10"><Link href="/projects" className="inline-flex items-center gap-2 font-semibold text-royal hover:text-cobalt">What you will build <ArrowRight className="size-4" /></Link></div>
        </div>
      </section>

      {/* Student projects & testimonials: verified only */}
      <section className="container-x py-20 lg:py-28">
        <SectionHeading eyebrow="Student projects" title={studentProjects.length ? "Projects built by our learners" : "Student showcase — coming with our first cohorts"} description={studentProjects.length ? undefined : "We publish a project only after the learner has agreed and the work has been reviewed. Until then, see the projects each programme is designed around."} />
        {studentProjects.length > 0 && (
          <ul className="mt-12 grid gap-5 md:grid-cols-3">
            {studentProjects.slice(0, 3).map((p) => (<li key={p.slug} className="rounded-[var(--radius-lg)] border border-line p-6"><h3 className="font-display text-lg font-semibold">{p.title}</h3><p className="mt-2 text-sm text-muted">{p.summary}</p></li>))}
          </ul>
        )}
        {testimonials.length > 0 && (
          <ul className="mt-12 grid gap-5 md:grid-cols-3">
            {testimonials.map((t) => (<li key={t.name} className="rounded-[var(--radius-lg)] bg-mist p-6"><blockquote className="leading-relaxed">“{t.quote}”</blockquote><p className="mt-4 text-sm text-muted">{t.name} · {t.programme}</p></li>))}
          </ul>
        )}
      </section>

      {/* Faculty + workshops */}
      <section className="container-x pb-20 lg:pb-28">
        <div className="grid gap-5 lg:grid-cols-2">
          <article className="rounded-[var(--radius-xl)] border border-line p-8 sm:p-10">
            <p className="eyebrow">Faculty</p>
            <h2 className="mt-4 font-display text-3xl font-semibold tracking-tight">Learn from verified mentors</h2>
            <p className="mt-4 leading-relaxed text-muted">{faculty.length ? "Meet the people who teach and review your work." : "We publish a faculty profile only once credentials and consent are verified. Ask our counsellors who will teach your batch."}</p>
            <Link href="/faculty" className="mt-6 inline-flex items-center gap-2 font-semibold text-royal hover:text-cobalt">About our faculty <ArrowRight className="size-4" /></Link>
          </article>
          <article className="rounded-[var(--radius-xl)] bg-navy-900 p-8 text-white sm:p-10">
            <p className="eyebrow text-sky">Workshops</p>
            <h2 className="mt-4 font-display text-3xl font-semibold tracking-tight text-white">AI workshops for colleges and teams</h2>
            <p className="mt-4 leading-relaxed text-white/65">A two-day hands-on AI workshop, or sessions customised with your faculty, for colleges in Bengaluru and beyond.</p>
            <div className="mt-6 flex flex-wrap gap-5">
              <Link href="/workshops/two-day-ai-workshop" className="inline-flex items-center gap-2 font-semibold text-sky hover:text-white">Two-day AI workshop <ArrowRight className="size-4" /></Link>
              <Link href="/workshops/college-ai-workshops" className="inline-flex items-center gap-2 font-semibold text-sky hover:text-white">College workshops <ArrowRight className="size-4" /></Link>
            </div>
          </article>
        </div>
      </section>

      {/* Learn */}
      <section className="border-y border-line bg-mist py-20 lg:py-24">
        <div className="container-x">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <SectionHeading eyebrow="Learn" title="Free guides on AI, ML and Python" />
            <Link href="/blog" className="inline-flex items-center gap-2 font-semibold text-royal hover:text-cobalt">All articles <ArrowRight className="size-4" /></Link>
          </div>
          <ul className="mt-12 grid gap-5 md:grid-cols-3">
            {posts.slice(0, 3).map((p) => (<li key={p.slug}><Card post={p} /></li>))}
          </ul>
        </div>
      </section>

      <Faq items={homeFaqs} eyebrow="FAQ" title="Questions about studying AI at Cognicsa Academy" />

      <EnquiryPanel id="apply" kind="admissions" title="Start your admission enquiry" text={`Tell us a little about yourself and we will contact you with current fee and batch details. Our programmes are based in ${site.city}; learners from across India are welcome to enquire.`} source="home" />
    </>
  );
}
