import Link from "next/link";
import { courses } from "@/lib/academy/content/courses";
import { studentProjects } from "@/lib/academy/content/people";
import { seoMetadata } from "@/lib/academy/seo";
import { PageHero } from "@/components/website/sections/page-hero";
import { CtaBand } from "@/components/website/sections/cta-band";

export async function generateMetadata() {
  return seoMetadata({
  title: "Project-Based AI Learning — Projects You Will Build",
  description: "See the projects built in Cognicsa Academy's AI, machine learning, generative AI, Python and software development programmes in Bengaluru.",
  path: "/projects",
});
}

export default function ProjectsPage() {
  return (
    <>
      <PageHero crumbs={[{ name: "Projects", path: "/projects" }]} eyebrow="Project-based learning" title="Learn by Building Real Projects" lead="Projects are the spine of every Cognicsa Academy programme. Here is what each course is designed around, and how projects are reviewed." />
      <section className="container-x py-16 lg:py-24">
        <h2 className="font-display text-3xl font-semibold tracking-tight">How project work runs</h2>
        <ol className="mt-8 grid gap-5 md:grid-cols-4">
          {[["Scope", "Define one user, one problem and a measurable result."], ["Build", "Work in Git with small, reviewed commits."], ["Evaluate", "Test against a baseline and examine failures honestly."], ["Present", "Demo, document and explain your trade-offs."]].map(([t, d], i) => (
            <li key={t} className="rounded-[var(--radius-lg)] border border-line p-6"><span className="font-mono text-sm text-royal">{String(i + 1).padStart(2, "0")}</span><h3 className="mt-3 font-display text-lg font-semibold">{t}</h3><p className="mt-2 text-sm text-muted">{d}</p></li>
          ))}
        </ol>
      </section>
      <section className="border-y border-line bg-mist py-16 lg:py-24">
        <div className="container-x">
          <h2 className="font-display text-3xl font-semibold tracking-tight">Projects designed into each programme</h2>
          <div className="mt-10 grid gap-5 md:grid-cols-2">
            {courses.map((c) => (
              <article key={c.slug} className="rounded-[var(--radius-lg)] border border-line bg-white p-7">
                <h3 className="font-display text-xl font-semibold"><Link href={`/courses/${c.slug}`} className="hover:text-royal">{c.name}</Link></h3>
                <ul className="mt-4 space-y-3 text-sm">{c.projects.map((p) => (<li key={p.title}><strong className="text-navy-900">{p.title}.</strong> <span className="text-muted">{p.text}</span></li>))}</ul>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section className="container-x py-16 lg:py-24">
        <h2 className="font-display text-3xl font-semibold tracking-tight">Student projects</h2>
        {studentProjects.length === 0 ? (
          <p className="mt-4 max-w-2xl leading-relaxed text-muted">This showcase will list projects built by Cognicsa Academy learners. We add a project only after the learner has given permission and the work has been reviewed, so nothing here is staged or invented.</p>
        ) : (
          <ul className="mt-8 grid gap-5 md:grid-cols-3">{studentProjects.map((p) => (<li key={p.slug} className="rounded-[var(--radius-lg)] border border-line p-6"><h3 className="font-display text-lg font-semibold">{p.title}</h3><p className="mt-2 text-sm text-muted">{p.summary}</p><p className="mt-3 text-xs text-subtle">{p.tech.join(" · ")}</p></li>))}</ul>
        )}
      </section>
      <CtaBand title="Build your first portfolio project with us" />
    </>
  );
}
