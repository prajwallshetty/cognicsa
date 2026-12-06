import { faculty } from "@/lib/academy/content/people";
import { seoMetadata } from "@/lib/academy/seo";
import { PageHero } from "@/components/website/sections/page-hero";
import { CtaBand } from "@/components/website/sections/cta-band";

// Thin until verified profiles exist: keep it out of the index.
export async function generateMetadata() {
  return seoMetadata({
  title: "Faculty and Mentors at Cognicsa Academy",
  description: "Meet the faculty and mentors teaching AI, machine learning and software development at Cognicsa Academy in Bengaluru.",
  path: "/faculty",
  noindex: faculty.length === 0,
});
}

export default function FacultyPage() {
  return (
    <>
      <PageHero crumbs={[{ name: "Faculty", path: "/faculty" }]} eyebrow="Faculty" title="Our Faculty and Mentors" lead="Learners deserve to know who is teaching them." />
      <section className="container-x py-16 lg:py-24">
        {faculty.length === 0 ? (
          <div className="max-w-2xl rounded-[var(--radius-lg)] border border-line bg-mist p-8">
            <h2 className="font-display text-2xl font-semibold">Profiles are published once verified</h2>
            <p className="mt-3 leading-relaxed text-muted">We list faculty only after their background has been verified and they have agreed to be featured. Until then, ask our counsellors who will teach your batch, and what their industry or teaching experience is, before you enrol.</p>
          </div>
        ) : (
          <ul className="grid gap-5 md:grid-cols-3">{faculty.map((f) => (<li key={f.slug} className="rounded-[var(--radius-lg)] border border-line p-6"><h2 className="font-display text-xl font-semibold">{f.name}</h2><p className="text-sm text-royal">{f.title}</p><p className="mt-3 text-sm text-muted">{f.bio}</p></li>))}</ul>
        )}
      </section>
      <CtaBand title="Ask who will teach your batch" />
    </>
  );
}
