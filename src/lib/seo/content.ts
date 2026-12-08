import "server-only";
import { updateTag } from "next/cache";
import { db } from "@/lib/prisma";
import { llmJson } from "@/lib/integrations/ai/run";
import { automationConfig } from "@/lib/services/system/automation-config";
import { allPosts, categories, slugify } from "@/lib/blog/posts";
import { absoluteUrl } from "@/lib/seo";
import { offerings } from "./catalogue";
import { searchSources, type Source } from "./providers";
import { checkQuality, existingTitles, type DraftShape } from "./quality";
import { generateLinkSuggestions } from "./links";

type Outline = { title: string; sections: { h: string; points: string[] }[]; faqs?: string[] };
type Written = DraftShape & { category?: string; courseSlug?: string; imagePrompt?: string; imageAlt?: string };

const SYSTEM = `You write original articles for the blog of Cognicsa (Bengaluru, India), a technology and engineering company: Cognicsa Technologies (AI, software engineering, embedded systems and IoT, industrial automation, digital transformation), Cognicsa Academy (AI and software training programmes and workshops) and Cognicsa Innovations.
Rules: be accurate and practical; never invent statistics, quotes, studies, company claims, salaries or placement outcomes; never promise jobs or guarantees; cite or mention only sources you were given; mention Bengaluru/India only where natural; no keyword stuffing; write for students, professionals and business readers, in clear British/Indian English.`;

export function readMinutes(d: DraftShape) {
  const words = [d.intro, ...d.sections.flatMap((s) => s.body.map((b) => (typeof b === "string" ? b : "list" in b ? b.list.join(" ") : "")))].join(" ").split(/\s+/).length;
  return Math.max(3, Math.round(words / 200));
}

async function uniqueSlug(base: string) {
  const posts = await allPosts();
  const taken = new Set([...posts.map((p) => p.slug), ...(await db().article.findMany({ select: { slug: true } })).map((a) => a.slug)]);
  let s = slugify(base).slice(0, 70) || "article";
  let i = 2;
  while (taken.has(s)) s = `${slugify(base).slice(0, 64)}-${i++}`;
  return s;
}

export function structuredDataFor(slug: string, d: DraftShape, authorName: string, date: Date) {
  const url = absoluteUrl(`/blog/${slug}`);
  const data: Record<string, unknown>[] = [
    { "@context": "https://schema.org", "@type": "Article", headline: d.title, description: d.description, datePublished: date.toISOString(), author: { "@type": "Organization", name: authorName }, mainEntityOfPage: url },
  ];
  if (d.faqs?.length) data.push({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: d.faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) });
  return data;
}

/** Validates model output into the article block format; drops anything malformed. */
export function sanitize(d: Written): Written {
  const sections = (d.sections ?? [])
    .filter((s) => s && typeof s.h === "string" && Array.isArray(s.body))
    .map((s) => ({
      h: s.h.trim().slice(0, 120),
      body: s.body
        .map((b) => (typeof b === "string" ? b.trim() : b && typeof b === "object" && "list" in b && Array.isArray(b.list) ? { list: b.list.map(String) } : b && typeof b === "object" && "code" in b ? { code: String(b.code), lang: "lang" in b ? String(b.lang) : undefined } : b && typeof b === "object" && "note" in b ? { note: String(b.note) } : null))
        .filter((b): b is NonNullable<typeof b> => b !== null && b !== ""),
    }))
    .filter((s) => s.body.length);
  return { ...d, title: String(d.title ?? "").trim(), description: String(d.description ?? "").trim(), intro: String(d.intro ?? "").trim(), sections, faqs: (d.faqs ?? []).filter((f) => f?.q && f?.a) };
}

/**
 * The AI article pipeline: research → outline → write → quality checks →
 * link suggestions → submit for approval. It NEVER publishes.
 */
export async function generateArticle(planId: string, log: (m: string) => void = () => {}) {
  const plan = await db().contentPlan.findUnique({ where: { id: planId }, include: { keyword: true } });
  if (!plan) throw new Error("Content plan not found.");
  if (plan.status === "DRAFTED") throw new Error("This plan has already been drafted.");
  // SEO_MAX_DRAFTS_PER_WEEK: AI drafts in any rolling 7 days, whether scheduled or started by hand.
  const cap = automationConfig().maxDraftsPerWeek;
  if (cap != null) {
    const recent = await db().article.count({ where: { source: "AI", createdAt: { gte: new Date(Date.now() - 7 * 86_400_000) } } });
    if (recent >= cap) throw new Error(`The weekly AI draft limit (${cap}, SEO_MAX_DRAFTS_PER_WEEK) is reached: ${recent} drafts were created in the last 7 days.`);
  }
  const course = offerings.find((o) => o.slug === plan.courseSlug) ?? offerings[0];
  const category = categories.find((c) => c.slug === plan.category)?.slug ?? categories[0].slug;
  if (plan.keyword?.needsVerification) throw new Error(`The keyword “${plan.keyword.term}” needs verification before it can be used in content. ${plan.keyword.verificationNote ?? ""}`);
  const keyword = plan.keyword?.term ?? null;

  log(`Researching "${plan.topic}"`);
  let sources: Source[] = [];
  try {
    sources = await searchSources(`${plan.topic} ${keyword ?? ""}`.trim());
  } catch (e) {
    log(`Research provider failed: ${e instanceof Error ? e.message : e}`);
  }
  log(sources.length ? `Collected ${sources.length} sources` : "No sources collected (no research provider connected or no results)");

  log("Creating outline");
  const outline = await llmJson<Outline>(
    "research",
    `${SYSTEM}\n\nTopic: ${plan.topic}\nAngle: ${plan.angle ?? "practical and beginner-friendly"}\nPrimary keyword: ${keyword ?? "none"}\nRelated Cognicsa page: ${course.name} (${course.path})\n${sources.length ? `Sources:\n${sources.map((s, i) => `[${i + 1}] ${s.title} (${s.url}): ${s.snippet}`).join("\n")}` : "No web sources are available; stick to well-established fundamentals."}\n\nProduce a detailed outline of 5–7 sections with key points, plus 3 FAQ questions. Return JSON: {"title":"...","sections":[{"h":"...","points":["..."]}],"faqs":["question"]}`,
    { purpose: "outline" },
  );

  log("Writing article");
  const written = sanitize(
    await llmJson<Written>(
      "writing",
      `${SYSTEM}\n\nWrite the full article from this outline: ${JSON.stringify(outline)}\n${sources.length ? `Facts may only come from these sources or from universally established knowledge:\n${sources.map((s, i) => `[${i + 1}] ${s.title}: ${s.snippet}`).join("\n")}` : ""}\nPrimary keyword (use naturally): ${keyword ?? "none"}\nLength: 800–1200 words. Include practical examples; code blocks only when useful.
Return JSON exactly: {"title":"...","metaTitle":"≤60 chars","description":"120–155 chars","intro":"2–3 sentence introduction","sections":[{"h":"heading","body":["paragraph", {"list":["item"]}, {"code":"...","lang":"python"}, {"note":"callout"}]}],"faqs":[{"q":"...","a":"..."}],"imagePrompt":"featured image prompt: abstract, no text, no people","imageAlt":"descriptive alt text"}`,
      { purpose: "article_writing" },
    ),
  );
  if (!written.title || written.sections.length < 3) throw new Error("The model returned an incomplete article.");

  log("Running quality checks");
  const quality = await checkQuality({ ...written, targetKeyword: keyword }, { sourced: sources.length > 0, existingTitles: [...(await existingTitles()), ...(await allPosts()).map((p) => p.title)] });

  const slug = await uniqueSlug(written.title);
  const article = await db().article.create({
    data: {
      slug,
      title: written.title,
      metaTitle: written.metaTitle?.slice(0, 70),
      description: written.description,
      category,
      intro: written.intro,
      sections: written.sections as never,
      faqs: written.faqs as never,
      courseSlug: course.slug,
      status: "IN_REVIEW",
      source: "AI",
      readMinutes: readMinutes(written),
      targetKeyword: keyword,
      imagePrompt: written.imagePrompt,
      imageAlt: written.imageAlt,
      sources: sources as never,
      qualityReport: quality as never,
      structuredData: structuredDataFor(slug, written, "Cognicsa Team", new Date()) as never,
      revisions: { create: { version: 1, snapshot: written as never, note: "AI draft" } },
    },
  });
  await db().contentPlan.update({ where: { id: plan.id }, data: { status: "DRAFTED", articleId: article.id } });
  await generateLinkSuggestions({ onlyArticleSlug: slug }).catch((e) => log(`Link suggestions failed: ${e}`));
  log(`Draft "${article.title}" submitted for approval (quality ${quality.score}/100)`);
  return article;
}

export async function publishArticle(id: string, reviewer: string) {
  const a = await db().article.update({ where: { id }, data: { status: "PUBLISHED", publishedAt: new Date(), reviewedBy: reviewer } });
  updateTag("posts");
  updateTag("links");
  return a;
}
