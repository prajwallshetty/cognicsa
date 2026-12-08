import "server-only";
import { db } from "@/lib/prisma";
import { llmJson } from "@/lib/integrations/ai/run";
import { allPosts, type Post, type Section } from "@/lib/blog/posts";
import { durationWeeks, getOffering, offerings } from "@/lib/seo/catalogue";
import { inventory, overlap, tokens } from "@/lib/seo/inventory";
import { sectionsToText } from "@/lib/seo/article-text";
import { checkQuality, existingTitles, type DraftShape } from "@/lib/seo/quality";
import { aggregate, windows } from "./metrics";
import { bust } from "./cache";
import { adoptArticle, snapshotArticle } from "./revisions";

export type Finding = { code: string; severity: "HIGH" | "MEDIUM" | "LOW"; message: string; detail?: string[] };

const flat = (p: Pick<Post, "intro" | "sections">) =>
  [p.intro, ...p.sections.flatMap((s) => [s.h, ...s.body.map((b) => (typeof b === "string" ? b : "list" in b ? b.list.join(" ") : "note" in b ? b.note : b.code))])].join("\n");
const GENERIC = new Set(["introduction", "conclusion", "overview", "summary", "more", "other", "tips", "final thoughts", "getting started", "background", "details"]);
const DAYS = 86_400_000;

async function checkUrl(u: string): Promise<string | null> {
  try {
    let r = await fetch(u, { method: "HEAD", redirect: "follow", signal: AbortSignal.timeout(8000), headers: { "User-Agent": "CognicsaSeoAudit/1.0" } });
    if (r.status === 405 || r.status === 403) r = await fetch(u, { method: "GET", redirect: "follow", signal: AbortSignal.timeout(8000), headers: { "User-Agent": "CognicsaSeoAudit/1.0" } });
    return r.status >= 400 ? `HTTP ${r.status}` : null;
  } catch (e) { return e instanceof Error ? e.message : "unreachable"; }
}

/** Deterministic review of one published article. Every finding is checkable and says what it is based on. */
export async function inspectArticle(p: Post): Promise<{ score: number; findings: Finding[] }> {
  const f: Finding[] = [];
  const text = flat(p);
  const words = text.split(/\s+/).filter(Boolean).length;
  const ageDays = Math.floor((Date.now() - new Date(p.updated ?? p.published).getTime()) / DAYS);
  if (ageDays > 180) f.push({ code: "STALE", severity: ageDays > 365 ? "HIGH" : "MEDIUM", message: `Last updated ${ageDays} days ago.`, detail: ["Facts, tool versions and examples may be out of date. Review before relying on it — the system cannot tell which statements are outdated without a human or a source."] });

  const external = [...new Set([...text.matchAll(/https?:\/\/[^\s)\]"']+/g)].map((m) => m[0].replace(/[.,;]+$/, "")))].slice(0, 15);
  const bad: string[] = [];
  for (const u of external) { const e = await checkUrl(u); if (e) bad.push(`${u} — ${e}`); }
  if (bad.length) f.push({ code: "BROKEN_REFERENCE", severity: "HIGH", message: `${bad.length} external reference(s) failed to load.`, detail: bad });
  const inv = new Set((await inventory()).map((x) => x.path));
  const badInternal = [...new Set([...text.matchAll(/\]\((\/[^)\s]*)\)/g)].map((m) => m[1].replace(/[#?].*$/, "")))].filter((x) => !inv.has(x));
  if (badInternal.length) f.push({ code: "BROKEN_INTERNAL_LINK", severity: "HIGH", message: "Internal links point to pages that do not exist.", detail: badInternal });

  if (words < 600) f.push({ code: "SHORT", severity: "MEDIUM", message: `Only ${words} words — likely too short to cover the topic fully.` });
  const thin = p.sections.filter((s) => s.body.map((b) => (typeof b === "string" ? b : "list" in b ? b.list.join(" ") : "")).join(" ").split(/\s+/).filter(Boolean).length < 60);
  if (thin.length) f.push({ code: "THIN_SECTION", severity: "MEDIUM", message: `${thin.length} section(s) have little explanation.`, detail: thin.map((s) => s.h) });
  const weak = p.sections.filter((s) => s.h.trim().split(/\s+/).length <= 1 || GENERIC.has(s.h.trim().toLowerCase()));
  const dup = p.sections.map((s) => s.h.toLowerCase()).filter((h, i, a) => a.indexOf(h) !== i);
  if (weak.length || dup.length) f.push({ code: "WEAK_HEADINGS", severity: "LOW", message: "Some headings are generic, one word or duplicated.", detail: [...weak.map((s) => s.h), ...dup] });
  const practical = ["artificial-intelligence", "software-engineering", "embedded-systems", "industrial-automation"].includes(p.category);
  const hasExample = p.sections.some((s) => s.body.some((b) => typeof b === "object" && "code" in b)) || /\b(for example|for instance|e\.g\.|such as)\b/i.test(text);
  if (practical && !hasExample) f.push({ code: "NO_EXAMPLES", severity: "MEDIUM", message: "No worked example, code block or “for example” found in a practical topic." });

  const course = getOffering(p.courseSlug);
  if (course && !text.includes(course.path) && !new RegExp(course.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i").test(text)) f.push({ code: "NO_COURSE_LINK", severity: "LOW", message: `Never mentions or links the related page (${course.name}) in the body.` });
  for (const c of offerings) {
    const total = durationWeeks(c.duration);
    if (total === null) continue;
    const m = new RegExp(`${c.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[^.]{0,80}?(\\d+)[- ](week|month)s?`, "i").exec(text);
    if (m) {
      const weeks = Number(m[1]) * (m[2].toLowerCase() === "month" ? 4.345 : 1);
      if (Math.abs(weeks - total) > 1.5) f.push({ code: "COURSE_INFO_MISMATCH", severity: "HIGH", message: `States ${m[1]} ${m[2]}s for ${c.name}, but its page says ${c.duration}.`, detail: [m[0]] });
    }
  }

  // Gaps measured from real queries that already land on this article.
  const { cur } = windows(28);
  const rows = (await aggregate(cur)).filter((r) => r.page === `/blog/${p.slug}` && r.impressions >= 10);
  const gaps = rows.filter((r) => tokens(r.query).length >= 2 && overlap(tokens(r.query), tokens(text)) < 0.6).sort((a, b) => b.impressions - a.impressions).slice(0, 8);
  if (gaps.length) f.push({ code: "QUERY_GAP", severity: "MEDIUM", message: `${gaps.length} real search quer${gaps.length > 1 ? "ies" : "y"} reach this article but are not answered in its text.`, detail: gaps.map((g) => `“${g.query}” — ${g.impressions} impressions, position ${g.position.toFixed(1)}`) });

  const weight = { HIGH: 18, MEDIUM: 9, LOW: 4 };
  return { score: Math.max(0, 100 - f.reduce((a, x) => a + weight[x.severity], 0)), findings: f };
}

export async function scanArticles(log: (m: string) => void = () => {}, limit = 40) {
  const posts = await allPosts();
  const reviews = new Map((await db().articleReview.findMany()).map((r) => [r.slug, r]));
  const order = posts.slice().sort((a, b) => (reviews.get(a.slug)?.checkedAt.getTime() ?? 0) - (reviews.get(b.slug)?.checkedAt.getTime() ?? 0)).slice(0, limit);
  let n = 0;
  for (const p of order) {
    const r = await inspectArticle(p);
    await db().articleReview.upsert({ where: { slug: p.slug }, create: { slug: p.slug, score: r.score, findings: r.findings as never }, update: { score: r.score, findings: r.findings as never, checkedAt: new Date() } });
    n++;
  }
  log(`Inspected ${n} articles`);
  return n;
}

export type Revised = DraftShape & { changes: string[] };

/** Asks the writing model for a revision that keeps valuable existing content. Returns the proposal; nothing is saved to the article. */
export async function proposeRefresh(slug: string, queries: string[] = []): Promise<{ revised: Revised; validation: { ok: boolean; problems: string[] } }> {
  const p = (await allPosts()).find((x) => x.slug === slug);
  if (!p) throw new Error("Article not found.");
  const review = await inspectArticle(p);
  const course = getOffering(p.courseSlug);
  const res = await llmJson<Revised>(
    "writing",
    `You are refreshing an existing article on the blog of Cognicsa (Bengaluru technology company: AI and software engineering services, embedded systems, automation, and Cognicsa Academy training). PRESERVE all accurate, valuable existing information, structure and voice. Change only what the findings require; add what is missing. Never invent statistics, studies, quotes, salaries, fees, dates or outcomes. Do not remove content unless it is wrong or duplicated. Where you cannot verify a fact, leave the original wording unchanged.
Link naturally to relevant Cognicsa pages using markdown [text](path) only for these pages: ${JSON.stringify(offerings.map((o) => ({ path: o.path, name: o.name, duration: o.duration })))}.
FINDINGS: ${JSON.stringify(review.findings.map((f) => ({ code: f.code, message: f.message, detail: f.detail })))}
REAL SEARCH QUERIES TO ANSWER (from Search Console): ${JSON.stringify(queries)}
RELATED PAGE: ${course ? JSON.stringify({ name: course.name, duration: course.duration, path: course.path }) : "none"}

CURRENT ARTICLE
Title: ${p.title}
SEO title: ${p.metaTitle ?? ""}
Description: ${p.description}
Intro: ${p.intro}
Body (## = heading):
${sectionsToText(p.sections)}
FAQs: ${JSON.stringify(p.faqs ?? [])}

Return JSON exactly: {"title":"...","metaTitle":"≤60 chars","description":"120–155 chars","intro":"...","sections":[{"h":"heading","body":["paragraph",{"list":["item"]},{"code":"...","lang":"python"},{"note":"callout"}]}],"faqs":[{"q":"...","a":"..."}],"changes":["short description of each change you made"]}`,
    { purpose: "content_refresh" },
  );
  if (!res.sections?.length || !res.title) throw new Error("The model returned an incomplete article.");
  const problems: string[] = [];
  const before = flat(p), after = flat({ intro: res.intro, sections: res.sections as Section[] });
  const bw = before.split(/\s+/).length, aw = after.split(/\s+/).length;
  if (aw < bw * 0.85) problems.push(`The revision is much shorter (${aw} vs ${bw} words): valuable content may have been removed.`);
  const paras = before.split("\n").filter((l) => l.split(/\s+/).length > 12);
  const kept = paras.filter((l) => after.includes(l.slice(0, 60)) || overlap(tokens(l), tokens(after)) >= 0.8).length;
  if (paras.length && kept / paras.length < 0.6) problems.push(`Only ${Math.round((kept / paras.length) * 100)}% of the original paragraphs are retained.`);
  const q = await checkQuality({ ...res, targetKeyword: p.slug ? null : null }, { sourced: true, existingTitles: (await existingTitles()).filter((t) => t.toLowerCase() !== p.title.toLowerCase()), useLlm: false });
  for (const c of q.checks) if (!c.ok && !/Web sources|Target keyword|Unique title|No templated|Readable|Statistics needing/.test(c.name)) problems.push(`${c.name}${c.note ? ` — ${c.note}` : ""}`);
  return { revised: res, validation: { ok: problems.length === 0, problems } };
}

/** Applies an approved revision: adopts built-in articles, snapshots before and after, and updates the live article. */
export async function applyRefresh(slug: string, revised: Revised, by: string) {
  const a0 = await adoptArticle(slug, by);
  const before = await snapshotArticle(a0.id, by, "Before content refresh");
  const a = await db().article.update({ where: { id: a0.id }, data: { title: revised.title, metaTitle: revised.metaTitle?.slice(0, 70) ?? null, description: revised.description, intro: revised.intro, sections: revised.sections as never, faqs: (revised.faqs ?? null) as never } });
  const after = await snapshotArticle(a.id, by, `Content refresh: ${revised.changes?.slice(0, 3).join("; ") ?? ""}`.slice(0, 200));
  if (a.status === "PUBLISHED") bust("posts", "links");
  return { articleId: a.id, before, after };
}
