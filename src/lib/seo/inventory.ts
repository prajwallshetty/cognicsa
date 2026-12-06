import "server-only";
import { courses } from "@/lib/academy/content/courses";
import { workshops } from "@/lib/academy/content/workshops";
import { allPosts } from "@/lib/academy/content/blog";

export type PageInfo = { path: string; type: "course" | "workshop" | "article" | "core"; title: string; description: string; text: string; courseSlug?: string; category?: string };

/** Everything indexable on the Academy, from static content and published CMS articles. */
export async function inventory(): Promise<PageInfo[]> {
  const posts = await allPosts();
  return [
    { path: "/", type: "core", title: "Cognicsa Academy — AI course in Bengaluru", description: "AI, machine learning, generative AI, Python and software courses in Bengaluru.", text: "" },
    { path: "/courses", type: "core", title: "AI, Machine Learning & Python Courses in Bengaluru", description: "All Cognicsa Academy courses.", text: "" },
    ...courses.map((c): PageInfo => ({ path: `/courses/${c.slug}`, type: "course", title: c.metaTitle, description: c.metaDescription, courseSlug: c.slug, text: [c.lead, ...c.overview, ...c.syllabus.flatMap((s) => [s.title, ...s.topics])].join(" ") })),
    ...workshops.map((w): PageInfo => ({ path: `/workshops/${w.slug}`, type: "workshop", title: w.metaTitle, description: w.metaDescription, text: [w.lead, ...w.outcomes].join(" ") })),
    ...posts.map((p): PageInfo => ({
      path: `/blog/${p.slug}`,
      type: "article",
      title: p.metaTitle ?? p.title,
      description: p.description,
      courseSlug: p.courseSlug,
      category: p.category,
      text: [p.intro, ...p.sections.flatMap((s) => [s.h, ...s.body.map((b) => (typeof b === "string" ? b : "list" in b ? b.list.join(" ") : ""))])].join(" "),
    })),
  ];
}

export const tokens = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((t) => t.length > 2 && !STOP.has(t));
const STOP = new Set(["the", "and", "for", "with", "your", "you", "are", "how", "what", "that", "this", "from", "can", "not", "course", "courses", "best", "near", "online", "training", "bangalore", "bengaluru", "india"]);

export const overlap = (a: string[], b: string[]) => {
  const B = new Set(b);
  const A = new Set(a);
  if (!A.size || !B.size) return 0;
  let n = 0;
  for (const t of A) if (B.has(t)) n++;
  return n / Math.min(A.size, B.size);
};
