import { notFound } from "next/navigation";
import { allPosts, authors, getAuthor } from "@/lib/content/blog";
import { JsonLd, seoMetadata } from "@/lib/seo";
import { absoluteUrl } from "@/lib/site";
import { PageHero } from "@/components/sections/page-hero";
import { Card } from "@/components/sections/blog-card";

export function generateStaticParams() {
  return authors.map((a) => ({ author: a.slug }));
}
export async function generateMetadata({ params }: PageProps<"/learn/author/[author]">) {
  const { author } = await params;
  const a = getAuthor(author);
  return a ? seoMetadata({ title: `${a.name} — Author`, description: a.bio, path: `/learn/author/${a.slug}` }) : {};
}
export default async function AuthorPage({ params }: PageProps<"/learn/author/[author]">) {
  const { author } = await params;
  const a = getAuthor(author);
  if (!a) notFound();
  const list = (await allPosts()).filter((p) => p.author === a.slug);
  return (
    <>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "ProfilePage", mainEntity: { "@type": "Organization", name: a.name, url: absoluteUrl(`/learn/author/${a.slug}`), description: a.bio } }} />
      <PageHero crumbs={[{ name: "Learn", path: "/learn" }, { name: a.name, path: `/learn/author/${a.slug}` }]} eyebrow={a.role} title={a.name} lead={a.bio} />
      <section className="container-x py-14 lg:py-20"><ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">{list.map((p) => (<li key={p.slug}><Card post={p} /></li>))}</ul></section>
    </>
  );
}
