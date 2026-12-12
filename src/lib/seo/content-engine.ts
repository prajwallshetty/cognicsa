import "server-only";
import { db } from "@/lib/prisma";
import { ai } from "@/lib/integrations/ai/orchestrator";
import { parseJson } from "@/lib/integrations/ai/tasks";
import { tavilySearch, type Source } from "@/lib/integrations/ai/research";
import { getSecret } from "@/lib/credentials";
import { categories } from "@/lib/blog/types";
import { offerings } from "./catalogue";
import { coverage } from "./keywords";
import { claimIssues } from "./keyword-rules";
import { similarTopic } from "./keyword-rules";
import { strategyGuardrails } from "./strategy";
import { XR_ARTICLE_TOPICS, XR_COURSE_SLUG } from "./programme-priority";

type Log = (m: string) => void;
const norm = (t: string) => t.toLowerCase().replace(/\s+/g, " ").trim().slice(0, 200);

async function research(query: string, log: Log): Promise<Source[]> {
  if (!(await getSecret("tavily"))) return [];
  try { return (await tavilySearch(query, { max: 4, module: "content", depth: "basic" })).sources; }
  catch (e) { log(`Research skipped: ${e instanceof Error ? e.message : e}`); return []; }
}

/**
 * Adds a few of the AR / VR / XR programme's supporting-article topics to the content plan (at most `max` per run, so the
 * programme never floods the queue). They are ordinary planned topics: briefing, drafting and every quality check still
 * apply, and nothing is published here. Priority 3 keeps them behind priority-1/2 plans such as AI Finishing School keywords.
 */
export async function planProgrammeTopics(log: Log = () => {}, max = 2) {
  const [plans, articles] = await Promise.all([db().contentPlan.findMany({ select: { topic: true }, take: 1000 }), db().article.findMany({ select: { title: true }, take: 1000 })]);
  const existing = [...plans.map((p) => p.topic), ...articles.map((a) => a.title)];
  let planned = 0;
  for (const t of XR_ARTICLE_TOPICS) {
    if (planned >= max) break;
    if (existing.some((e) => similarTopic(e, t.topic))) continue;
    const kw = await db().keyword.findUnique({ where: { term: norm(t.keyword) }, select: { id: true } });
    await db().contentPlan.create({ data: { topic: t.topic, angle: "Supporting article for the AR / VR / XR & Spatial Computing programme: explain the topic accurately for learners and engineers, then link to the programme page where relevant.", category: t.category, courseSlug: XR_COURSE_SLUG, keywordId: kw?.id, priority: 3, source: "programme:ar-vr-xr" } });
    existing.push(t.topic);
    planned++;
  }
  log(`AR / VR / XR programme topics: ${planned} planned`);
  return planned;
}

/** Topics the site does not cover yet, from keyword coverage gaps. Duplicates of existing plans and articles are dropped. */
export async function contentGapAnalysis(log: Log = () => {}, max = 6) {
  await planProgrammeTopics(log);
  const cov = await coverage();
  const gapTerms = cov.filter((c) => c.status === "gap").map((c) => c.term);
  if (!gapTerms.length) { log("No uncovered keywords: nothing to plan."); return { planned: 0, skippedDuplicates: 0 }; }
  const kws = await db().keyword.findMany({ where: { term: { in: gapTerms.slice(0, 80) }, needsVerification: false, status: { notIn: ["IGNORED", "ARCHIVED"] } }, orderBy: [{ priority: "asc" }, { score: { sort: "desc", nulls: "last" } }], take: 25 });
  const [plans, articles] = await Promise.all([db().contentPlan.findMany({ select: { topic: true }, take: 500 }), db().article.findMany({ select: { title: true }, take: 500 })]);
  const existing = [...plans.map((p) => p.topic), ...articles.map((a) => a.title)];
  const sources = await research(`${kws[0]?.term ?? gapTerms[0]} guide questions India`, log);
  const r = await ai("content.gap", `Plan up to ${max} blog articles or landing-page topics for Cognicsa (Bengaluru technology company: custom software, web/mobile apps, ERP/CRM, AI/ML/generative AI, AI automation, agents and chatbots, consulting) and Cognicsa Academy (industrial training and internships for engineering students, the AI Finishing School as its top programme, and the AR / VR / XR & Spatial Computing programme) that close these keyword gaps. Each must answer a real reader question; do not create thin pages for single keywords. ${strategyGuardrails.join(" ")}
Gap keywords (priority order): ${JSON.stringify(kws.map((k) => ({ term: k.term, intent: k.intent, cluster: k.cluster, priority: k.priority })))}
Already planned or published (do not duplicate): ${JSON.stringify(existing.slice(0, 120))}
${sources.length ? `Current web context (research evidence, not facts to copy):\n${sources.map((s) => `- ${s.title}: ${s.snippet.slice(0, 160)}`).join("\n")}\n` : ""}Categories: ${JSON.stringify(categories.map((c) => c.slug))}
Related pages (courseSlug): ${JSON.stringify(offerings.map((o) => ({ slug: o.slug, name: o.name })))}
Return JSON: {"topics":[{"topic":"working title","keyword":"primary keyword from the gap list","angle":"what makes it useful and original","category":"one category slug","courseSlug":"one related page slug","why":"the gap it closes"}]}`,
    { module: "content", validate: (p) => (Array.isArray((p as { topics?: unknown }).topics) ? null : "missing topics array") });
  const topics = parseJson<{ topics: { topic: string; keyword?: string; angle?: string; category: string; courseSlug: string; why?: string }[] }>(r.text).topics;
  const slugs = new Set(offerings.map((o) => o.slug)), cats = new Set(categories.map((c) => c.slug as string));
  let planned = 0, dup = 0;
  for (const t of topics) {
    if (!t.topic || !cats.has(t.category) || !slugs.has(t.courseSlug)) continue;
    if (existing.some((e) => similarTopic(e, t.topic))) { dup++; continue; }
    const kw = t.keyword ? await db().keyword.findUnique({ where: { term: norm(t.keyword) } }) : null;
    await db().contentPlan.create({ data: { topic: t.topic.slice(0, 200), angle: t.angle ?? t.why ?? null, category: t.category, courseSlug: t.courseSlug, keywordId: kw?.id, priority: kw?.priority ?? 4, source: "gap-analysis" } });
    existing.push(t.topic);
    planned++;
  }
  log(`Content gaps: ${planned} topics planned, ${dup} duplicates skipped (${r.provider}${r.cached ? ", cached" : ""})`);
  return { planned, skippedDuplicates: dup };
}

export type Brief = { outline: { h: string; points: string[] }[]; faqs: string[]; primaryKeyword: string | null; secondaryKeywords: string[]; internalLinks: { path: string; anchor: string }[]; schema: string[]; sources: Source[]; claimsToVerify: string[]; generatedWith: string };

/** A writing brief for a planned topic. Sources carry the time they were retrieved; claims that need a human check are listed. */
export async function generateBrief(planId: string, log: Log = () => {}) {
  const plan = await db().contentPlan.findUnique({ where: { id: planId }, include: { keyword: true } });
  if (!plan) throw new Error("Content plan not found.");
  if (plan.keyword?.needsVerification) throw new Error(`The keyword “${plan.keyword.term}” needs verification before it can be used in content. ${plan.keyword.verificationNote ?? ""}`);
  const sources = await research(`${plan.topic} ${plan.keyword?.term ?? ""}`.trim(), log);
  const secondary = plan.keyword?.cluster ? (await db().keyword.findMany({ where: { cluster: plan.keyword.cluster, needsVerification: false, status: { notIn: ["IGNORED", "ARCHIVED"] }, NOT: { id: plan.keywordId ?? "" } }, take: 6, orderBy: { priority: "asc" } })).map((k) => k.term) : [];
  const course = offerings.find((o) => o.slug === plan.courseSlug);
  const r = await ai("content.brief", `Write a content brief for a Cognicsa blog article. Be specific and practical; do not invent statistics, customers, case studies, certifications, affiliations or guarantees.
Topic: ${plan.topic}\nAngle: ${plan.angle ?? "practical, beginner-friendly"}\nPrimary keyword: ${plan.keyword?.term ?? "none"}\nSecondary keywords: ${JSON.stringify(secondary)}\nRelated page: ${course ? `${course.name} (${course.path})` : "none"}
${sources.length ? `Research sources:\n${sources.map((s, i) => `[${i + 1}] ${s.title}: ${s.snippet.slice(0, 200)}`).join("\n")}` : "No web research available."}
Return JSON: {"outline":[{"h":"section heading","points":["..."]}],"faqs":["question"],"schema":["Article","FAQPage"],"claimsToVerify":["any factual claim the writer must check"]}`,
    { module: "content", validate: (p) => (Array.isArray((p as { outline?: unknown }).outline) && (p as { outline: unknown[] }).outline.length >= 3 ? null : "outline needs at least 3 sections") });
  const j = parseJson<{ outline: Brief["outline"]; faqs?: string[]; schema?: string[]; claimsToVerify?: string[] }>(r.text);
  const links = offerings.filter((o) => o.slug === plan.courseSlug).map((o) => ({ path: o.path, anchor: o.anchors?.[0] ?? o.name }));
  const flagged = claimIssues(JSON.stringify(j));
  const brief: Brief = { outline: j.outline.slice(0, 9), faqs: (j.faqs ?? []).slice(0, 6), primaryKeyword: plan.keyword?.term ?? null, secondaryKeywords: secondary, internalLinks: links, schema: j.schema ?? ["Article"], sources, claimsToVerify: [...(j.claimsToVerify ?? []), ...flagged.map((f) => `Unverified claim pattern in the brief: ${f}`)].slice(0, 12), generatedWith: `${r.provider}/${r.model}` };
  await db().contentPlan.update({ where: { id: planId }, data: { brief: brief as never, briefAt: new Date() } });
  log(`Brief for "${plan.topic}" (${r.provider}${r.cached ? ", cached" : ""})`);
  return brief;
}

export async function briefPendingPlans(limit = 3, log: Log = () => {}) {
  const plans = await db().contentPlan.findMany({ where: { status: "PLANNED", briefAt: null }, orderBy: [{ priority: "asc" }, { createdAt: "asc" }], take: limit });
  let n = 0;
  for (const p of plans) { await generateBrief(p.id, log); n++; }
  return n;
}
