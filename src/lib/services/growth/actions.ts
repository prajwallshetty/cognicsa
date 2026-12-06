import "server-only";
import { db } from "@/lib/prisma";
import type { SeoAction } from "@/generated/prisma/client";
import { llmJson } from "@/lib/integrations/ai/run";
import { allPosts, categories } from "@/lib/blog/posts";
import { offerings } from "@/lib/seo/catalogue";
import { inventory, overlap, tokens } from "@/lib/seo/inventory";
import { generateArticle } from "@/lib/seo/content";
import { generateLinkSuggestions } from "@/lib/seo/links";
import { audit } from "@/lib/auth/session";
import { bust } from "./cache";
import { type Candidate } from "./detect";
import { learningStats } from "./learning";
import { DAY, LAG_DAYS } from "./metrics";
import { NEVER_AUTO, getAutonomy } from "./settings";
import { startExperiment, rollbackExperiment } from "./experiments";
import { applyRefresh, proposeRefresh, type Revised } from "./refresh";
import { restoreRevision } from "./revisions";

export const OPEN_STATUSES = ["PROPOSED", "PREPARED", "APPROVED", "POSTPONED", "EXECUTED"] as const;
export type Actor = { id: string | null; email: string };
export const SYSTEM: Actor = { id: null, email: "autopilot" };

const BANNED = [/guarantee[ds]?\b/i, /100\s*%\s*placement/i, /assured (job|placement)/i, /best (ai )?course in/i, /top[- ]rated/i, /number one|#1\b/i];
const periodKey = () => Math.floor(Date.now() / (28 * DAY));
const confW = { HIGH: 1, MEDIUM: 0.8, LOW: 0.55 } as const, diffW = { EASY: 1, MEDIUM: 1.2, HARD: 1.6 } as const;

export function priorityOf(c: Candidate, mult: number) {
  const v = 30 * Math.log10(1 + Math.max(0, c.weight)) * confW[c.confidence] * mult / diffW[c.difficulty];
  return Math.max(c.floor ?? 0, Math.min(100, Math.round(v)));
}

/** Inserts candidates idempotently: skips anything already open, recently rejected, or already created this period. */
export async function ingest(cands: Candidate[], maxNew: number) {
  const stats = await learningStats();
  const ranked = cands.map((c) => ({ c, p: priorityOf(c, stats.get(c.kind)?.multiplier ?? 1) })).sort((a, b) => b.p - a.p);
  let created = 0, skipped = 0;
  for (const { c, p } of ranked) {
    if (created >= maxNew) break;
    const open = await db().seoAction.findFirst({ where: { dedupeKey: { startsWith: `${c.base}#` }, OR: [{ status: { in: [...OPEN_STATUSES] } }, { status: "REJECTED", decidedAt: { gte: new Date(Date.now() - 56 * DAY) } }, { status: "MEASURED", executedAt: { gte: new Date(Date.now() - 28 * DAY) } }] }, select: { id: true } });
    if (open) { skipped++; continue; }
    const requiresApproval = true;
    try {
      await db().seoAction.create({ data: {
        kind: c.kind, title: c.title.slice(0, 200), path: c.path, reason: c.reason, evidence: c.evidence as never, basis: c.basis, priority: p, impact: c.impact as never,
        confidence: c.confidence, confidenceWhy: c.confidenceWhy, difficulty: c.difficulty, risk: c.risk, solution: c.solution, payload: (c.payload ?? {}) as never, requiresApproval,
        successMetric: c.successMetric as never, dedupeKey: `${c.base}#${periodKey()}`,
      } });
      created++;
    } catch (e) { if ((e as { code?: string }).code === "P2002") skipped++; else throw e; }
  }
  return { created, skipped };
}

type Pay = Record<string, unknown>;
const pay = (a: SeoAction) => (a.payload ?? {}) as Pay;
const isArticlePath = (p: string | null) => Boolean(p?.startsWith("/blog/") && p.split("/").length === 3);
const REFRESH_KINDS = new Set(["growing_query", "content_depth", "declining_page", "declining_visibility"]);

function validateTitleDesc(p: Pay, current: { title?: string; description?: string }): string[] {
  const problems: string[] = [];
  const t = String(p.proposedTitle ?? ""), d = String(p.proposedDescription ?? "");
  if (t) {
    if (t.length > 65) problems.push(`Title is ${t.length} characters (max 65).`);
    if (t.length < 20) problems.push("Title is very short.");
    if (t === current.title) problems.push("Title is unchanged.");
  }
  if (d) {
    if (d.length < 110 || d.length > 160) problems.push(`Description is ${d.length} characters (aim for 110–160).`);
    if (d === current.description) problems.push("Description is unchanged.");
  }
  if (!t && !d) problems.push("No proposed text.");
  if (BANNED.some((r) => r.test(`${t} ${d}`))) problems.push("Contains an unsupported promise or superlative (guarantee, #1, best course…).");
  return problems;
}

export async function validateAction(a: SeoAction): Promise<{ ok: boolean; problems: string[] }> {
  const p = pay(a), problems: string[] = [];
  if (a.kind === "ctr_fix") {
    const page = (await inventory()).find((x) => x.path === a.path);
    problems.push(...validateTitleDesc(p, { title: page?.title, description: page?.description }));
    if (p.proposedTitle && p.query && overlap(tokens(String(p.query)), tokens(String(p.proposedTitle))) < 0.5) problems.push("The proposed title does not reflect the query wording.");
  }
  if (a.kind === "apply_links") {
    const n = await db().linkSuggestion.count({ where: { toPath: String(p.toPath), status: "PENDING" } });
    if (!n) problems.push("No pending link suggestions remain for this page.");
  }
  if (p.revised) {
    const rv = (p.revisedValidation as { problems?: string[] } | undefined)?.problems ?? [];
    problems.push(...rv);
  }
  if (a.kind === "content_gap" && p.planId) {
    const plan = await db().contentPlan.findUnique({ where: { id: String(p.planId) } });
    if (!plan || plan.status !== "PLANNED") problems.push("The planned topic is no longer available.");
  }
  return { ok: problems.length === 0, problems };
}

/** Generates the artifact an action needs (new title, refreshed article, planned topic…). Never changes anything live. */
export async function prepareAction(id: string): Promise<SeoAction> {
  const a = await db().seoAction.findUniqueOrThrow({ where: { id } });
  const p = pay(a);
  const inv = await inventory();
  const page = inv.find((x) => x.path === a.path);
  if (a.kind === "ctr_fix") {
    const queries = [String(p.query)];
    const r = await llmJson<{ title: string; description: string; rationale: string }>("writing",
      `Rewrite the SEO title and meta description for this page of Cognicsa (cognicsa.com: AI and software engineering services, embedded systems, automation, and Cognicsa Academy training, Bengaluru) to earn more clicks for the search query, WITHOUT misleading and without inventing facts, prices, placements or guarantees.
Page: ${a.path}\nCurrent title: ${page?.title}\nCurrent description: ${page?.description}\nSearch queries it ranks for: ${JSON.stringify(queries)}\nPage summary: ${(page?.text ?? "").slice(0, 600)}
Rules: title ≤ 60 characters and includes the query's key words naturally; description 120–155 characters, specific, with a clear benefit/next step. Return JSON {"title":"...","description":"...","rationale":"one sentence"}`, { purpose: "ctr_fix" });
    p.proposedTitle = r.title?.trim(); p.proposedDescription = r.description?.trim(); p.rationale = r.rationale;
  } else if (a.kind === "content_gap") {
    const query = String(p.query);
    const r = await llmJson<{ topic: string; angle: string; category: string; courseSlug: string }>("research",
      `Plan ONE useful blog article for Cognicsa (cognicsa.com: AI and software engineering services, embedded systems, automation, and Cognicsa Academy training, Bengaluru) that answers this real search query: "${query}". It must serve the searcher's real question.
Categories: ${JSON.stringify(categories.map((c) => c.slug))}\nRelated pages (courseSlug): ${JSON.stringify(offerings.map((o) => ({ slug: o.slug, name: o.name })))}\nExisting titles (avoid duplicates): ${JSON.stringify((await allPosts()).map((x) => x.title))}
Return JSON {"topic":"working title","angle":"what makes it useful","category":"slug","courseSlug":"slug"}`, { purpose: "gap_topic" });
    if (!categories.some((c) => c.slug === r.category) || !offerings.some((o) => o.slug === r.courseSlug)) throw new Error("The model chose an unknown category or related page.");
    const kw = await db().keyword.upsert({ where: { term: query.toLowerCase() }, create: { term: query.toLowerCase() }, update: {} });
    const plan = await db().contentPlan.create({ data: { topic: r.topic.slice(0, 200), angle: r.angle, category: r.category, courseSlug: r.courseSlug, keywordId: kw.id } });
    p.planId = plan.id; p.topic = r.topic;
  } else if (REFRESH_KINDS.has(a.kind) && isArticlePath(a.path)) {
    const slug = a.path!.slice(6);
    const queries = ((a.evidence as { queries?: ({ query: string } | string)[]; query?: string }).queries ?? []).map((q) => (typeof q === "string" ? q : q.query)).concat(a.evidence && (a.evidence as { query?: string }).query ? [(a.evidence as { query: string }).query] : []);
    const r = await proposeRefresh(slug, [...new Set(queries)].slice(0, 8));
    p.revised = r.revised; p.revisedValidation = r.validation;
  } else if (["growing_query", "content_depth", "declining_page", "declining_visibility", "low_conversion"].includes(a.kind)) {
    const r = await llmJson<{ recommendations: string[] }>("research",
      `Give 3–5 specific, practical on-page recommendations for this page of the Cognicsa website. Base them ONLY on the data below; do not invent causes or numbers.\nPage: ${a.path}\nProblem: ${a.reason}\nData: ${JSON.stringify(a.evidence)}\nPage title: ${page?.title}\nReturn JSON {"recommendations":["..."]}`, { purpose: "page_recommendations" });
    p.recommendation = r.recommendations;
  } else return a;
  await db().seoAction.update({ where: { id }, data: { payload: p as never } });
  const fresh = await db().seoAction.findUniqueOrThrow({ where: { id } });
  const v = await validateAction(fresh);
  return db().seoAction.update({ where: { id }, data: { validation: v as never, status: v.ok && fresh.status === "PROPOSED" ? "PREPARED" : fresh.status } });
}

export async function savePayloadEdit(id: string, edit: Pay) {
  const a = await db().seoAction.findUniqueOrThrow({ where: { id } });
  if (!["PROPOSED", "PREPARED", "POSTPONED"].includes(a.status)) throw new Error("This action can no longer be edited.");
  const p = { ...pay(a), ...edit };
  await db().seoAction.update({ where: { id }, data: { payload: p as never } });
  const v = await validateAction({ ...a, payload: p as never });
  return db().seoAction.update({ where: { id }, data: { validation: v as never, status: v.ok && a.status === "PROPOSED" ? "PREPARED" : a.status } });
}

export async function decide(id: string, decision: "approve" | "reject" | "postpone", by: Actor, opts: { days?: number } = {}) {
  const a = await db().seoAction.findUniqueOrThrow({ where: { id } });
  if (!["PROPOSED", "PREPARED", "POSTPONED", "APPROVED"].includes(a.status)) throw new Error("This action is already decided.");
  const base = { decidedBy: by.email, decidedAt: new Date() };
  if (decision === "approve") {
    const v = (a.validation as { ok?: boolean; problems?: string[] } | null);
    if (v && v.ok === false) throw new Error(`Fix validation problems first: ${v.problems?.join(" · ")}`);
    await db().seoAction.update({ where: { id }, data: { ...base, status: "APPROVED", postponedUntil: null } });
  } else if (decision === "reject") await db().seoAction.update({ where: { id }, data: { ...base, status: "REJECTED" } });
  else await db().seoAction.update({ where: { id }, data: { ...base, status: "POSTPONED", postponedUntil: new Date(Date.now() + (opts.days ?? 14) * DAY) } });
  await audit(by.id ? { id: by.id, email: by.email } : null, `growth.${decision}`, "SeoAction", id);
}

const MANUAL_KINDS = new Set(["cannibalisation", "technical", "low_conversion", "growing_query", "content_depth", "declining_page", "declining_visibility"]);

/** Carries out an APPROVED action (or an autopilot-eligible one), then starts its measurement window. */
export async function executeAction(id: string, by: Actor): Promise<string> {
  const a = await db().seoAction.findUniqueOrThrow({ where: { id } });
  const auto = by === SYSTEM;
  if (a.status !== "APPROVED" && !auto) throw new Error("Approve the action first.");
  if (auto && (NEVER_AUTO.has(a.kind) || !["PROPOSED", "PREPARED"].includes(a.status))) throw new Error("Not eligible for automatic execution.");
  const v = a.validation as { ok?: boolean; problems?: string[] } | null;
  if (v && v.ok === false) throw new Error(`Validation failed: ${v.problems?.join(" · ")}`);
  const p = pay(a);
  const metric = (a.successMetric as { windowDays: number }).windowDays;
  let info = "";
  try {
    if (a.kind === "ctr_fix") {
      if (!a.path) throw new Error("No page.");
      const types: ["TITLE" | "DESCRIPTION", string][] = [];
      if (p.proposedTitle) types.push(["TITLE", String(p.proposedTitle)]);
      else if (p.proposedDescription) types.push(["DESCRIPTION", String(p.proposedDescription)]);
      if (!types.length) throw new Error("Prepare a proposal first.");
      const exp = await startExperiment({ name: `${a.title}`.slice(0, 120), type: types[0][0], path: a.path, variant: types[0][1], hypothesis: a.reason, evalDays: metric, actionId: a.id, by: by.email });
      if (types[0][0] === "TITLE" && p.proposedDescription) {
        // description changes ride along in the same measured window (recorded on the action)
        const { setOverride } = await import("./overrides");
        await setOverride(a.path, { description: String(p.proposedDescription) }, by.email, `Action: ${a.title}`);
      }
      p.experimentId = exp.id; info = `Started experiment “${exp.name}”.`;
    } else if (a.kind === "apply_links") {
      const pending = await db().linkSuggestion.findMany({ where: { toPath: String(p.toPath), status: "PENDING" } });
      if (!pending.length) throw new Error("No pending suggestions remain.");
      await db().linkSuggestion.updateMany({ where: { id: { in: pending.map((x) => x.id) } }, data: { status: "APPROVED", decidedBy: by.email } });
      p.appliedIds = pending.map((x) => x.id); bust("links"); info = `Approved ${pending.length} link(s).`;
    } else if (a.kind === "missing_links") {
      const n = await generateLinkSuggestions(); info = `${n} new link suggestion(s) created for review.`;
    } else if (a.kind === "content_gap") {
      if (!p.planId) throw new Error("Prepare the planned topic first.");
      const art = await generateArticle(String(p.planId));
      p.articleId = art.id; info = `Draft “${art.title}” created and queued for review (not published).`;
    } else if (p.revised) {
      const slug = a.path!.slice(6);
      const r = await applyRefresh(slug, p.revised as Revised, by.email);
      p.refreshed = r; info = `Article updated (revision v${r.after}). Roll back to v${r.before} at any time.`;
    } else if (MANUAL_KINDS.has(a.kind)) {
      info = "Marked as implemented manually by an administrator.";
    } else throw new Error("This action type cannot be executed.");
  } catch (e) {
    await db().seoAction.update({ where: { id }, data: { status: "FAILED", error: e instanceof Error ? e.message : String(e) } });
    throw e;
  }
  const now = new Date();
  await db().seoAction.update({ where: { id }, data: { status: "EXECUTED", executedAt: now, measureAt: new Date(now.getTime() + (metric + LAG_DAYS) * DAY), payload: { ...p, executionNote: info } as never, decidedBy: a.decidedBy ?? by.email, decidedAt: a.decidedAt ?? now, error: null } });
  await audit(by.id ? { id: by.id, email: by.email } : null, auto ? "growth.auto_execute" : "growth.execute", "SeoAction", id, { kind: a.kind, info });
  return info;
}

export async function rollbackAction(id: string, by: Actor): Promise<string> {
  const a = await db().seoAction.findUniqueOrThrow({ where: { id } });
  const p = pay(a);
  if (!["EXECUTED", "MEASURED"].includes(a.status)) throw new Error("Nothing to roll back.");
  let info = "";
  if (a.kind === "ctr_fix" && p.experimentId) {
    await rollbackExperiment(String(p.experimentId), by.email);
    if (p.proposedTitle && p.proposedDescription && a.path) { const { setOverride } = await import("./overrides"); await setOverride(a.path, { description: null }, by.email, `Rollback: ${a.title}`); }
    info = "Experiment rolled back; original text restored.";
  } else if (a.kind === "apply_links" && Array.isArray(p.appliedIds)) {
    await db().linkSuggestion.updateMany({ where: { id: { in: p.appliedIds as string[] } }, data: { status: "REJECTED", decidedBy: by.email } }); bust("links"); info = "Links removed.";
  } else if (p.refreshed) {
    const r = p.refreshed as { articleId: string; before: number };
    await restoreRevision(r.articleId, r.before, by.email); info = `Article restored to v${r.before}.`;
  } else throw new Error("This action has no automatic rollback (it was a manual or draft-creating action).");
  await db().seoAction.update({ where: { id }, data: { payload: { ...p, rolledBack: true, rollbackNote: info } as never } });
  await audit(by.id ? { id: by.id, email: by.email } : null, "growth.rollback", "SeoAction", id, { info });
  return info;
}

/** Mode 3 only: executes explicitly allowed, low-risk kinds. Everything else waits for a human. */
export async function autoExecute(log: (m: string) => void): Promise<number> {
  const s = await getAutonomy();
  if (s.mode !== 3 || !s.autoKinds.length) return 0;
  const today = new Date(Date.now() - (Date.now() % DAY));
  const doneToday = await db().seoAction.count({ where: { decidedBy: "autopilot", executedAt: { gte: today } } });
  let budget = s.maxAutoPerDay - doneToday, n = 0;
  const cands = await db().seoAction.findMany({ where: { kind: { in: s.autoKinds }, status: { in: ["PROPOSED", "PREPARED"] } }, orderBy: { priority: "desc" }, take: 20 });
  for (const a of cands) {
    if (budget <= 0) break;
    if (a.kind === "ctr_fix") {
      if (!a.path || a.path === "/") continue;
      const recent = await db().seoAction.count({ where: { path: a.path, status: { in: ["EXECUTED", "MEASURED"] }, executedAt: { gte: new Date(Date.now() - 28 * DAY) } } });
      if (recent || !a.payload || !(a.payload as Pay).proposedTitle) continue;
    }
    if (!(a.validation as { ok?: boolean } | null)?.ok && a.kind !== "apply_links") continue;
    try { const info = await executeAction(a.id, SYSTEM); log(`Autopilot: ${a.title} — ${info}`); budget--; n++; } catch (e) { log(`Autopilot skipped “${a.title}”: ${e instanceof Error ? e.message : e}`); }
  }
  return n;
}
