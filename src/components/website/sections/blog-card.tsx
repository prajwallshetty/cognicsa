import Link from "next/link";
import { categories, type Post } from "@/lib/academy/content/blog";
import { PostArt } from "@/components/website/blog/post-art";

export function Card({ post }: { post: Post }) {
  const cat = categories.find((c) => c.slug === post.category)!;
  return (
    <Link href={`/blog/${post.slug}`} className="group flex h-full flex-col overflow-hidden rounded-[var(--radius-lg)] border border-line bg-white transition-[border-color,box-shadow] hover:border-royal/30 hover:shadow-lift">
      <PostArt category={post.category} className="h-40 w-full" />
      <div className="flex flex-1 flex-col p-6">
        <p className="eyebrow">{cat.name}</p>
        <h3 className="mt-3 font-display text-xl leading-snug font-semibold tracking-tight text-navy-900 group-hover:text-royal">{post.title}</h3>
        <p className="mt-3 flex-1 text-sm leading-relaxed text-muted">{post.description}</p>
        <p className="mt-5 text-xs text-subtle">{post.readMinutes} min read · <time dateTime={post.published}>{new Date(post.published).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</time></p>
      </div>
    </Link>
  );
}
