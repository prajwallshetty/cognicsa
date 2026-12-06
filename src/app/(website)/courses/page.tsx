import Link from "next/link";
import { courses } from "@/lib/academy/content/courses";
import { JsonLd, seoMetadata } from "@/lib/academy/seo";
import { absoluteUrl } from "@/lib/academy/site";
import { PageHero } from "@/components/website/sections/page-hero";
import { CourseCard } from "@/components/website/sections/course-card";
import { CtaBand } from "@/components/website/sections/cta-band";

export async function generateMetadata() {
  return seoMetadata({
  title: "AI, Machine Learning & Python Courses in Bengaluru",
  description: "Compare Cognicsa Academy's AI, machine learning, generative AI, Python and software development courses in Bengaluru: duration, eligibility, syllabus and projects.",
  path: "/courses",
});
}

export default function CoursesPage() {
  return (
    <>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "ItemList", itemListElement: courses.map((c, i) => ({ "@type": "ListItem", position: i + 1, url: absoluteUrl(`/courses/${c.slug}`), name: c.name })) }} />
      <PageHero crumbs={[{ name: "Courses", path: "/courses" }]} eyebrow="Courses" title="AI, Machine Learning and Software Courses in Bengaluru" lead="Six programmes from a four-week introduction to a six-month finishing school. Every course is project-based and lists its eligibility, syllabus, weekly outcomes and assessment up front." />
      <section className="container-x py-16 lg:py-24">
        <ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {courses.map((c) => (<li key={c.slug}><CourseCard course={c} featured={c.slug === "ai-finishing-school"} /></li>))}
        </ul>
        <div className="mt-16 overflow-x-auto rounded-[var(--radius-lg)] border border-line">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <caption className="sr-only">Comparison of Cognicsa Academy courses</caption>
            <thead className="bg-mist text-navy-900"><tr><th scope="col" className="p-4">Course</th><th scope="col" className="p-4">Duration</th><th scope="col" className="p-4">Level</th><th scope="col" className="p-4">Starts from</th></tr></thead>
            <tbody>
              {courses.map((c) => (
                <tr key={c.slug} className="border-t border-line">
                  <th scope="row" className="p-4 font-semibold"><Link className="text-royal hover:text-cobalt" href={`/courses/${c.slug}`}>{c.name}</Link></th>
                  <td className="p-4">{c.duration}</td><td className="p-4">{c.level}</td>
                  <td className="p-4 text-muted">{c.eligibility.split(".")[0]}.</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-6 text-sm text-muted">Not sure which course fits? Book a counselling call — we will recommend a path based on your background, not on what is easiest to sell.</p>
      </section>
      <CtaBand />
    </>
  );
}
