import Link from "next/link";
import { allPosts, categories } from "@/lib/academy/content/blog";
import { seoMetadata } from "@/lib/academy/seo";
import { PageHero } from "@/components/website/sections/page-hero";
import { Card } from "@/components/website/sections/blog-card";
import { CtaBand } from "@/components/website/sections/cta-band";

export async function generateMetadata() {
  return seoMetadata({
  title: "Learn AI, Machine Learning & Python — Free Guides",
  description: "Free, original guides on AI fundamentals, machine learning, generative AI, Python, AI careers and software development from the Cognicsa Academy team in Bengaluru.",
  path: "/blog",
});
}

export default async function LearnPage() {
  const posts = await allPosts();
  return (
    <>
      <PageHero crumbs={[{ name: "Blog", path: "/blog" }]} eyebrow="Learn" title="Learn AI, Machine Learning and Python" lead="Original, practical guides from the Cognicsa Academy curriculum team." />
      <section className="container-x py-14 lg:py-20">
        <ul className="flex flex-wrap gap-2" aria-label="Categories">
          {categories.map((c) => (<li key={c.slug}><Link href={`/blog/category/${c.slug}`} className="inline-block rounded-full border border-line px-4 py-2 text-sm text-ink transition-colors hover:border-royal hover:text-royal">{c.name}</Link></li>))}
        </ul>
        <ul className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">{posts.map((p) => (<li key={p.slug}><Card post={p} /></li>))}</ul>
      </section>
      <CtaBand title="Ready to move from reading to building?" />
    </>
  );
}
