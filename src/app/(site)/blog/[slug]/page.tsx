import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { PageHero } from "@/components/sections/page-hero";
import { CtaBand } from "@/components/sections/cta-band";
import { Blocks } from "@/components/blog/rich-text";
import { JsonLd, ORG_ID, absoluteUrl } from "@/lib/seo";
import { site } from "@/lib/site";
import { allPosts, getAuthor, getCategory, relatedFrom } from "@/lib/blog/posts";
import { approvedLinks, pageOverride } from "@/lib/blog/live";
import { applyLinks } from "@/lib/blog/apply-links";
import { getOffering } from "@/lib/seo/catalogue";

// Cache Components needs at least one param at build time; this one never matches an article and 404s.
const PLACEHOLDER = "__none__";

export async function generateStaticParams() {
  const posts = await allPosts();
  return posts.length ? posts.map((p) => ({ slug: p.slug })) : [{ slug: PLACEHOLDER }];
}

async function find(slug: string) {
  return (await allPosts()).find((p) => p.slug === slug);
}

export async function generateMetadata({ params }: PageProps<"/blog/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const post = await find(slug);
  if (!post) return { title: "Article not found", robots: { index: false, follow: false } };
  const path = `/blog/${post.slug}`;
  const o = await pageOverride(path);
  const title = o?.title ?? post.metaTitle ?? post.title;
  const description = o?.description ?? post.description;
  return {
    title: { absolute: o?.title || post.metaTitle ? title : `${title} | ${site.name}` },
    description,
    alternates: { canonical: path },
    openGraph: { type: "article", url: path, title, description, publishedTime: post.published, modifiedTime: post.updated },
    twitter: { card: "summary_large_image", title, description },
  };
}

const fmt = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });

export default async function BlogPostPage({ params }: PageProps<"/blog/[slug]">) {
  const { slug } = await params;
  const all = await allPosts();
  const post = all.find((p) => p.slug === slug);
  if (!post) notFound();

  const path = `/blog/${post.slug}`;
  const offering = getOffering(post.courseSlug);
  const applied = applyLinks(post.sections, await approvedLinks(path));
  const sections = applied.sections;
  // The related programme/service is already shown in its own box below.
  const leftover = applied.leftover.filter((l) => l.toPath !== offering?.path);
  const author = getAuthor(post.author);
  const related = relatedFrom(all, post);

  const articleLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.description,
    url: absoluteUrl(path),
    mainEntityOfPage: absoluteUrl(path),
    datePublished: post.published,
    dateModified: post.updated ?? post.published,
    author: { "@type": "Organization", name: author?.name ?? site.name },
    publisher: { "@id": ORG_ID },
    articleSection: getCategory(post.category)?.name,
    ...(post.image ? { image: absoluteUrl(post.image.url) } : {}),
  };
  const faqLd = post.faqs?.length
    ? {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: post.faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
      }
    : null;

  return (
    <>
      <JsonLd data={articleLd} />
      {faqLd && <JsonLd data={faqLd} />}
      <PageHero
        crumbs={[
          { name: "Insights", path: "/blog" },
          { name: post.title, path },
        ]}
        eyebrow={getCategory(post.category)?.name ?? "Insights"}
        title={post.title}
        intro={post.intro}
      />
      <article className="container-x max-w-3xl py-20">
        <p className="text-sm text-muted">
          {author?.name ?? site.name} · {fmt(post.published)} · {post.readMinutes} min read
          {post.reviewedBy && <> · Reviewed by {post.reviewedBy}</>}
        </p>
        {post.image && (
          <figure className="mt-8">
            {/* eslint-disable-next-line @next/next/no-img-element -- dimensions of uploaded images are not known */}
            <img src={post.image.url} alt={post.image.alt} className="w-full rounded-[var(--radius-md)]" />
            <figcaption className="mt-2 text-xs text-muted">{post.image.credit}</figcaption>
          </figure>
        )}
        {sections.map((s) => (
          <section key={s.h} className="mt-12 space-y-5">
            <h2 className="font-display text-2xl font-semibold tracking-[-0.02em] text-navy-900">{s.h}</h2>
            <Blocks blocks={s.body} />
          </section>
        ))}
        {post.faqs?.length ? (
          <section className="mt-14 space-y-6">
            <h2 className="font-display text-2xl font-semibold tracking-[-0.02em] text-navy-900">Frequently asked questions</h2>
            {post.faqs.map((f) => (
              <div key={f.q}>
                <h3 className="font-semibold text-navy-900">{f.q}</h3>
                <p className="mt-2 leading-relaxed text-ink/80">{f.a}</p>
              </div>
            ))}
          </section>
        ) : null}
        {post.references?.length ? (
          <section className="mt-14">
            <h2 className="font-display text-xl font-semibold text-navy-900">Sources and further reading</h2>
            <ul className="mt-4 list-disc space-y-2 pl-5 text-sm">
              {post.references.map((r) => (
                <li key={r.url}>
                  <a href={r.url} target="_blank" rel="noopener noreferrer nofollow" className="break-words text-royal underline underline-offset-2 hover:text-cobalt">
                    {r.title}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {offering && (
          <p className="mt-14 rounded-[var(--radius-md)] border border-royal/20 bg-royal-soft p-6 text-navy-900">
            Related from Cognicsa:{" "}
            <Link href={offering.path} className="font-semibold text-royal underline underline-offset-2 hover:text-cobalt">
              {offering.name}
            </Link>
          </p>
        )}
        {(leftover.length > 0 || related.length > 0) && (
          <section className="mt-14">
            <h2 className="font-display text-xl font-semibold text-navy-900">Related reading</h2>
            <ul className="mt-4 space-y-3">
              {leftover.map((l) => (
                <li key={l.toPath}>
                  <Link href={l.toPath} className="group inline-flex items-center gap-2 font-medium text-royal hover:text-cobalt">
                    {l.anchor}
                    <ArrowRight className="size-4" aria-hidden />
                  </Link>
                </li>
              ))}
              {related.map((r) => (
                <li key={r.slug}>
                  <Link href={`/blog/${r.slug}`} className="group inline-flex items-center gap-2 font-medium text-royal hover:text-cobalt">
                    {r.title}
                    <ArrowRight className="size-4" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </article>
      <CtaBand />
    </>
  );
}
