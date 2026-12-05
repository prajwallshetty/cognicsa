import { notFound } from "next/navigation";
import { allPosts, categories, getCategory } from "@/lib/content/blog";
import { seoMetadata } from "@/lib/seo";
import { PageHero } from "@/components/sections/page-hero";
import { Card } from "@/components/sections/blog-card";

export function generateStaticParams() {
  return categories.map((c) => ({ category: c.slug }));
}
export async function generateMetadata({ params }: PageProps<"/learn/category/[category]">) {
  const { category } = await params;
  const c = getCategory(category);
  return c ? seoMetadata({ title: `${c.name} Articles`, description: `${c.blurb} Guides from Cognicsa Academy, Bengaluru.`, path: `/learn/category/${c.slug}` }) : {};
}
export default async function CategoryPage({ params }: PageProps<"/learn/category/[category]">) {
  const { category } = await params;
  const c = getCategory(category);
  if (!c) notFound();
  const list = (await allPosts()).filter((p) => p.category === c.slug);
  return (
    <>
      <PageHero crumbs={[{ name: "Learn", path: "/learn" }, { name: c.name, path: `/learn/category/${c.slug}` }]} eyebrow="Category" title={c.name} lead={c.blurb} />
      <section className="container-x py-14 lg:py-20"><ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">{list.map((p) => (<li key={p.slug}><Card post={p} /></li>))}</ul></section>
    </>
  );
}
