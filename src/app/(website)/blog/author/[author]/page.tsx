import { notFound } from "next/navigation";
import { allPosts, authors, getAuthor } from "@/lib/academy/content/blog";
import { JsonLd, seoMetadata } from "@/lib/academy/seo";
import { absoluteUrl } from "@/lib/academy/site";
import { PageHero } from "@/components/website/sections/page-hero";
import { Card } from "@/components/website/sections/blog-card";

export function generateStaticParams() {
  return authors.map((a) => ({ author: a.slug }));
}
export async function generateMetadata({ params }: PageProps<"/blog/author/[author]">) {
  const { author } = await params;
  const a = getAuthor(author);
  return a ? seoMetadata({ title: `${a.name} — Author`, description: a.bio, path: `/blog/author/${a.slug}` }) : {};
}
export default async function AuthorPage({ params }: PageProps<"/blog/author/[author]">) {
  const { author } = await params;
  const a = getAuthor(author);
  if (!a) notFound();
  const list = (await allPosts()).filter((p) => p.author === a.slug);
  return (
    <>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "ProfilePage", mainEntity: { "@type": "Organization", name: a.name, url: absoluteUrl(`/blog/author/${a.slug}`), description: a.bio } }} />
      <PageHero crumbs={[{ name: "Blog", path: "/blog" }, { name: a.name, path: `/blog/author/${a.slug}` }]} eyebrow={a.role} title={a.name} lead={a.bio} />
      <section className="container-x py-14 lg:py-20"><ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">{list.map((p) => (<li key={p.slug}><Card post={p} /></li>))}</ul></section>
    </>
  );
}
