import "server-only";
import { db } from "@/lib/prisma";
import { courses } from "@/lib/academy/content/courses";
import { inventory, type PageInfo } from "./inventory";

/** Natural anchor phrases for each target page. First match found in the source text wins. */
function anchorCandidates(t: PageInfo): string[] {
  const base: Record<string, string[]> = {
    "/courses/python-programming": ["Python course", "Python programming", "learn Python", "Python"],
    "/courses/ai-machine-learning": ["machine learning course", "machine learning", "AI and machine learning", "ML"],
    "/courses/generative-ai": ["generative AI course", "generative AI", "large language models", "LLM applications", "RAG"],
    "/courses/ai-finishing-school": ["AI Finishing School", "finishing school", "industry-ready", "career"],
    "/courses/four-week-ai-training": ["four-week AI training", "practical AI training", "AI for beginners"],
    "/courses/software-development": ["software development course", "full-stack development", "software development"],
    "/workshops/two-day-ai-workshop": ["two-day AI workshop", "AI workshop"],
    "/workshops/college-ai-workshops": ["college AI workshops", "AI workshops for colleges"],
  };
  const c = courses.find((x) => `/courses/${x.slug}` === t.path);
  return [...(base[t.path] ?? []), ...(c ? [c.name] : [])];
}

const wordMatch = (text: string, phrase: string) => new RegExp(`(^|[^\\w])${phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=$|[^\\w])`, "i").exec(text);

/**
 * Proposes contextual internal links for approval. Targets: an article's own course page,
 * related courses, same-category articles, and workshop pages for AI-practice articles.
 * Suggestions are created as PENDING; nothing changes on the site until an administrator approves them.
 */
export async function generateLinkSuggestions(opts: { onlyArticleSlug?: string } = {}) {
  const pages = await inventory();
  const byPath = new Map(pages.map((p) => [p.path, p]));
  const sources = pages.filter((p) => (p.type === "article" || p.type === "course") && (!opts.onlyArticleSlug || p.path === `/blog/${opts.onlyArticleSlug}`));
  let created = 0;

  for (const from of sources) {
    const targets: PageInfo[] = [];
    if (from.type === "article") {
      const own = byPath.get(`/courses/${from.courseSlug}`);
      if (own) targets.push(own);
      targets.push(...pages.filter((p) => p.type === "article" && p.path !== from.path && p.category === from.category).slice(0, 2));
      if (/workshop|hands-on|project/i.test(from.text.slice(0, 1500))) {
        const w = byPath.get("/workshops/two-day-ai-workshop");
        if (w) targets.push(w);
      }
    } else {
      const c = courses.find((x) => `/courses/${x.slug}` === from.path);
      for (const r of c?.related ?? []) {
        const t = byPath.get(`/courses/${r}`);
        if (t) targets.push(t);
      }
      targets.push(...pages.filter((p) => p.type === "article" && p.courseSlug === c?.slug).slice(0, 2));
    }

    for (const t of targets) {
      if (t.path === from.path) continue;
      const phrases = t.type === "article" ? [t.title] : anchorCandidates(t);
      const hit = phrases.map((p) => ({ p, m: wordMatch(from.text, p) })).find((x) => x.m);
      const anchor = hit ? from.text.slice(hit.m!.index + hit.m![1].length, hit.m!.index + hit.m![1].length + hit.p.length) : t.type === "article" ? t.title : (phrases[phrases.length - 1] ?? t.title);
      const reason = hit ? `"${anchor}" appears in the text — link it to ${t.title}.` : `Relevant to ${t.title}; no natural anchor in the text, so it would appear under "Related reading".`;
      try {
        await db().linkSuggestion.create({ data: { fromPath: from.path, toPath: t.path, anchor, reason } });
        created++;
      } catch {
        // Already suggested (unique on from/to/anchor).
      }
    }
  }
  return created;
}
