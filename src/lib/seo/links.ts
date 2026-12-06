import "server-only";
import { db } from "@/lib/prisma";
import { getOffering, offeringByPath, offerings } from "./catalogue";
import type { Section } from "@/lib/blog/types";
import { inventory, type PageInfo } from "./inventory";

const articleText = (intro: string, sections: Section[]) =>
  [intro, ...(sections ?? []).flatMap((s) => [s.h, ...s.body.map((b) => (typeof b === "string" ? b : "list" in b ? b.list.join(" ") : ""))])].join(" ");

/** Natural anchor phrases for each target page, from the offering's own name. First match found in the source text wins. */
function anchorCandidates(t: PageInfo): string[] {
  return offeringByPath(t.path)?.anchors ?? [t.title];
}

const wordMatch = (text: string, phrase: string) => new RegExp(`(^|[^\\w])${phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=$|[^\\w])`, "i").exec(text);

/**
 * Proposes contextual internal links for approval. Links are placed in blog articles (the website's other pages
 * are written in code and are never rewritten). Targets: the article's own programme/workshop/service page,
 * other offerings the text already names, and same-category articles.
 * Suggestions are created as PENDING; nothing changes on the site until an administrator approves them.
 */
export async function generateLinkSuggestions(opts: { onlyArticleSlug?: string } = {}) {
  const pages = await inventory();
  const byPath = new Map(pages.map((p) => [p.path, p]));
  // Articles still being written or reviewed get suggestions too, so links can be approved before publishing.
  const unpublished = (await db().article.findMany({ where: { status: { in: ["DRAFT", "IN_REVIEW", "APPROVED"] } } })).map((a): PageInfo => ({
    path: `/blog/${a.slug}`,
    type: "article",
    title: a.metaTitle ?? a.title,
    description: a.description,
    courseSlug: a.courseSlug,
    category: a.category,
    text: articleText(a.intro, a.sections as unknown as Section[]),
  }));
  const sources = [...pages.filter((p) => p.type === "article"), ...unpublished].filter((p) => !opts.onlyArticleSlug || p.path === `/blog/${opts.onlyArticleSlug}`);
  let created = 0;

  for (const from of sources) {
    const targets: PageInfo[] = [];
    const own = getOffering(from.courseSlug);
    const ownPage = own && byPath.get(own.path);
    if (ownPage) targets.push(ownPage);
    const named = offerings.filter((o) => o.slug !== own?.slug && o.anchors.some((a) => wordMatch(from.text, a)));
    targets.push(...named.map((o) => byPath.get(o.path)).filter((p): p is PageInfo => !!p).slice(0, 2));
    targets.push(...pages.filter((p) => p.type === "article" && p.path !== from.path && p.category === from.category).slice(0, 2));

    for (const t of targets) {
      if (t.path === from.path) continue;
      const phrases = t.type === "article" ? [t.title] : anchorCandidates(t);
      const hit = phrases.map((p) => ({ p, m: wordMatch(from.text, p) })).find((x) => x.m);
      const anchor = hit ? from.text.slice(hit.m!.index + hit.m![1].length, hit.m!.index + hit.m![1].length + hit.p.length) : t.type === "article" ? t.title : (phrases[0] ?? t.title);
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
