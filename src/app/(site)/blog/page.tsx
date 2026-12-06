import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import { PageHero } from "@/components/sections/page-hero";
import { CtaBand } from "@/components/sections/cta-band";
import { Reveal } from "@/components/motion/reveal";
import { pageMetadata } from "@/lib/seo";
import { allPosts, getCategory } from "@/lib/blog/posts";
import { withSeoOverrides } from "@/lib/seo/page-metadata";

const metadata: Metadata = pageMetadata({
  title: "Insights",
  description: "Articles from Cognicsa on artificial intelligence, software engineering, embedded systems, automation and technology careers.",
  path: "/blog",
});

const seo = withSeoOverrides(metadata);

/** Articles published from the admin panel. The index stays out of search results until there is something to read. */
export async function generateMetadata(): Promise<Metadata> {
  const [base, posts] = await Promise.all([seo(), allPosts()]);
  return posts.length ? base : { ...base, robots: { index: false, follow: true } };
}

const fmt = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });

export default async function BlogIndexPage() {
  const posts = await allPosts();
  return (
    <>
      <PageHero
        crumbs={[{ name: "Insights", path: "/blog" }]}
        eyebrow="Insights"
        title="Ideas from the Cognicsa team."
        highlight={["Cognicsa"]}
        intro="Practical writing on AI, software, embedded systems and the skills behind them."
        pageType="CollectionPage"
      />
      <section className="container-x py-20 lg:py-28">
        {posts.length === 0 ? (
          <p className="max-w-2xl text-lg leading-relaxed text-muted">No articles have been published yet. Please check back soon.</p>
        ) : (
          <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {posts.map((p, i) => (
              <Reveal key={p.slug} delay={Math.min(i, 5) * 0.05}>
                <li className="h-full">
                  <Link
                    href={`/blog/${p.slug}`}
                    className="group flex h-full flex-col rounded-[var(--radius-lg)] border border-line bg-white p-7 transition-colors hover:border-royal/40"
                  >
                    <p className="eyebrow">{getCategory(p.category)?.name ?? "Insights"}</p>
                    <h2 className="mt-4 font-display text-xl leading-snug font-semibold tracking-[-0.02em] text-navy-900">{p.title}</h2>
                    <p className="mt-3 flex-1 leading-relaxed text-muted">{p.description}</p>
                    <p className="mt-6 flex items-center justify-between text-sm text-muted">
                      <span>
                        {fmt(p.published)} · {p.readMinutes} min read
                      </span>
                      <ArrowRight className="size-4 text-royal transition-transform group-hover:translate-x-0.5" aria-hidden />
                    </p>
                  </Link>
                </li>
              </Reveal>
            ))}
          </ul>
        )}
      </section>
      <CtaBand />
    </>
  );
}
