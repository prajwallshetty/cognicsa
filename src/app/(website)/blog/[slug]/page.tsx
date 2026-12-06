import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { allPosts, getAuthor, getCategory, relatedFrom, slugify, staticSlugs } from "@/lib/academy/content/blog";
import { approvedLinks } from "@/lib/academy/content/live";
import { applyLinks } from "@/lib/academy/content/apply-links";
import { Faq } from "@/components/sections/faq";
import { getCourse } from "@/lib/academy/content/courses";
import { JsonLd, seoMetadata } from "@/lib/academy/seo";
import { absoluteUrl, site } from "@/lib/academy/site";
import { Breadcrumbs } from "@/components/sections/breadcrumbs";
import { Blocks } from "@/components/website/blog/rich-text";
import { PostArt } from "@/components/website/blog/post-art";
import { Card } from "@/components/website/sections/blog-card";
import { Button } from "@/components/website/ui/button";

export function generateStaticParams() {
  return staticSlugs.map((slug) => ({ slug }));
}
export async function generateMetadata({ params }: PageProps<"/blog/[slug]">) {
  const { slug } = await params;
  const p = (await allPosts()).find((x) => x.slug === slug);
  return p ? seoMetadata({ title: p.metaTitle ?? p.title, description: p.description, path: `/blog/${p.slug}`, type: "article", publishedTime: p.published, modifiedTime: p.updated ?? p.published }) : {};
}

const fmt = (d: string) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });

export default async function PostPage({ params }: PageProps<"/blog/[slug]">) {
  const { slug } = await params;
  const all = await allPosts();
  const post = all.find((x) => x.slug === slug);
  if (!post) notFound();
  const author = getAuthor(post.author)!;
  const cat = getCategory(post.category)!;
  const course = getCourse(post.courseSlug)!;
  const related = relatedFrom(all, post);
  const path = `/blog/${post.slug}`;
  const { sections, leftover } = applyLinks(post.sections, await approvedLinks(path));

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Article",
          headline: post.title,
          description: post.description,
          datePublished: post.published,
          dateModified: post.updated ?? post.published,
          author: { "@type": "Organization", name: author.name, url: absoluteUrl(`/blog/author/${author.slug}`) },
          publisher: { "@id": absoluteUrl("/#organization") },
          mainEntityOfPage: absoluteUrl(path),
          articleSection: cat.name,
          inLanguage: "en-IN",
        }}
      />
      <article>
        <header className="border-b border-line bg-mist">
          <div className="container-x max-w-4xl py-10 sm:py-14">
            <Breadcrumbs items={[{ name: "Blog", path: "/blog" }, { name: cat.name, path: `/blog/category/${cat.slug}` }, { name: post.title, path }]} />
            <p className="eyebrow mt-8"><Link href={`/blog/category/${cat.slug}`}>{cat.name}</Link></p>
            <h1 className="mt-4 font-display text-[2rem] leading-[1.1] font-semibold tracking-[-0.03em] sm:text-5xl">{post.title}</h1>
            <p className="mt-5 text-lg leading-relaxed text-muted">{post.intro}</p>
            <p className="mt-6 text-sm text-muted">
              By <Link href={`/blog/author/${author.slug}`} className="font-semibold text-navy-900 hover:text-royal">{author.name}</Link> · Published <time dateTime={post.published}>{fmt(post.published)}</time>
              {post.updated && <> · Updated <time dateTime={post.updated}>{fmt(post.updated)}</time></>} · {post.readMinutes} min read
              {post.reviewedBy && <> · Reviewed by {post.reviewedBy}</>}
            </p>
          </div>
        </header>
        <div className="container-x max-w-4xl py-12">
          <PostArt category={post.category} className="mb-10 h-52 w-full rounded-[var(--radius-lg)]" />
          <nav aria-label="Table of contents" className="mb-12 rounded-[var(--radius-lg)] border border-line bg-mist p-6">
            <p className="eyebrow">In this article</p>
            <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm">
              {sections.map((s) => (<li key={s.h}><a href={`#${slugify(s.h)}`} className="text-muted hover:text-royal">{s.h}</a></li>))}
            </ol>
          </nav>
          <div className="space-y-12">
            {sections.map((s) => (
              <section key={s.h} aria-labelledby={slugify(s.h)} className="space-y-4">
                <h2 id={slugify(s.h)} className="scroll-mt-24 font-display text-2xl font-semibold tracking-tight sm:text-3xl">{s.h}</h2>
                <Blocks blocks={s.body} />
              </section>
            ))}
          </div>

          {leftover.length > 0 && (
            <div className="mt-12"><h2 className="font-display text-xl font-semibold">Related reading</h2><ul className="mt-3 space-y-2">{leftover.map((l) => <li key={l.toPath}><Link href={l.toPath} className="font-semibold text-royal hover:text-cobalt">{l.anchor}</Link></li>)}</ul></div>
          )}
          <aside className="mt-16 rounded-[var(--radius-xl)] bg-navy-900 p-8 text-white sm:p-10" aria-label="Related course">
            <p className="eyebrow text-sky">Go further</p>
            <h2 className="mt-3 font-display text-2xl font-semibold text-white">{course.name} — {course.duration}, {site.city}</h2>
            <p className="mt-3 max-w-xl leading-relaxed text-white/65">{course.lead}</p>
            <Button asChild variant="light" className="mt-6"><Link href={`/courses/${course.slug}`}>See the syllabus <ArrowRight /></Link></Button>
          </aside>
        </div>
      </article>
      {post.faqs && post.faqs.length > 0 && <Faq items={post.faqs} />}
      <section className="border-t border-line bg-mist py-16">
        <div className="container-x"><h2 className="font-display text-2xl font-semibold">Related articles</h2>
          <ul className="mt-8 grid gap-5 md:grid-cols-3">{related.map((p) => (<li key={p.slug}><Card post={p} /></li>))}</ul></div>
      </section>
    </>
  );
}
