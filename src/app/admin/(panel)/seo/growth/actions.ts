"use server";

import { revalidatePath } from "next/cache";
import { audit } from "@/lib/auth/session";
import { can, type Role } from "@/lib/auth/permissions";
import { db } from "@/lib/prisma";
import { guard, str, type Res } from "@/lib/admin-action";
import { runNow } from "@/lib/services/jobs/run-now";
import { decide, executeAction, prepareAction, rollbackAction, savePayloadEdit, type Actor } from "@/lib/services/growth/actions";
import { evaluateExperiment, experimentTypes, rollbackExperiment, startExperiment, type ExperimentType } from "@/lib/services/growth/experiments";
import { proposeRefresh } from "@/lib/services/growth/refresh";
import { restoreRevision } from "@/lib/services/growth/revisions";
import { addCompetitor, crawlCompetitor, analyseCompetitors } from "@/lib/services/growth/competitors";
import { AUTO_ELIGIBLE, NEVER_AUTO, saveAutonomy, type Mode } from "@/lib/services/growth/settings";
import { stages } from "@/lib/services/growth/brain";

const actor = (u: { id: string; email: string }): Actor => ({ id: u.id, email: u.email });
/** Changing a LIVE article needs the same permission as publishing it. */
async function needPublish(id: string, role: string) {
  const a = await db().seoAction.findUnique({ where: { id }, select: { kind: true, payload: true } });
  if (a && (a.kind === "refresh_article" || (a.payload as { revised?: unknown } | null)?.revised) && !can(role as Role, "content.publish")) throw new Error("Approving or executing a change to a live article requires the content.publish permission.");
}
const done = () => { revalidatePath("/admin/seo/growth", "layout"); };
const RUNNABLE = new Set(["daily_monitor", "measure_results", "keyword_scoring", "content_refresh_scan", "competitor_scan", "site_crawl", "link_suggestions"]);

export async function runWorkflow(_p: Res, fd: FormData): Promise<Res> {
  return guard("growth.manage", async (u) => {
    const type = str(fd, "type");
    if (!RUNNABLE.has(type)) throw new Error("Unknown workflow.");
    const r = await runNow(type);
    await audit(u, "growth.run", "Job", type);
    done();
    return r;
  });
}

export async function prepare(_p: Res, fd: FormData): Promise<Res> {
  return guard("growth.manage", async () => {
    const a = await prepareAction(str(fd, "id"));
    done();
    const v = a.validation as { ok?: boolean; problems?: string[] } | null;
    return v?.ok === false ? `Prepared, but validation found problems: ${v.problems?.join(" · ")}` : "Prepared and validated. Review it, then approve.";
  });
}

export async function editPayload(_p: Res, fd: FormData): Promise<Res> {
  return guard("growth.manage", async (u) => {
    const edit: Record<string, unknown> = {};
    if (fd.has("proposedTitle")) edit.proposedTitle = str(fd, "proposedTitle");
    if (fd.has("proposedDescription")) edit.proposedDescription = str(fd, "proposedDescription");
    const a = await savePayloadEdit(str(fd, "id"), edit);
    await audit(u, "growth.edit", "SeoAction", a.id);
    done();
    const v = a.validation as { ok?: boolean; problems?: string[] } | null;
    return v?.ok === false ? `Saved. Still failing: ${v.problems?.join(" · ")}` : "Saved and valid.";
  });
}

export async function decision(_p: Res, fd: FormData): Promise<Res> {
  return guard("growth.manage", async (u) => {
    const d = str(fd, "decision");
    if (d !== "approve" && d !== "reject" && d !== "postpone") throw new Error("Unknown decision.");
    if (d === "approve") await needPublish(str(fd, "id"), u.role);
    await decide(str(fd, "id"), d, actor(u), { days: Number(str(fd, "days")) || 14 });
    done();
    return d === "approve" ? "Approved. Nothing has changed yet — press Execute." : d === "reject" ? "Rejected. It will not be proposed again for 8 weeks." : "Postponed.";
  });
}

export async function execute(_p: Res, fd: FormData): Promise<Res> {
  return guard("growth.manage", async (u) => {
    await needPublish(str(fd, "id"), u.role);
    const info = await executeAction(str(fd, "id"), actor(u));
    done();
    return info;
  });
}

export async function rollback(_p: Res, fd: FormData): Promise<Res> {
  return guard("growth.manage", async (u) => {
    const info = await rollbackAction(str(fd, "id"), actor(u));
    done();
    return info;
  });
}

export async function createExperiment(_p: Res, fd: FormData): Promise<Res> {
  return guard("growth.manage", async (u) => {
    const type = str(fd, "type") as ExperimentType;
    if (!(type in experimentTypes)) throw new Error("Choose an experiment type.");
    let variant = str(fd, "variant");
    if (type === "INTERNAL_LINK") variant = JSON.stringify({ to: str(fd, "linkTo"), anchor: str(fd, "anchor") });
    const exp = await startExperiment({ name: str(fd, "name") || `${experimentTypes[type].label} test`, type, path: str(fd, "path"), variant, hypothesis: str(fd, "hypothesis") || undefined, evalDays: Number(str(fd, "evalDays")) || 28, original: str(fd, "original") || undefined, by: u.email });
    await audit(u, "growth.experiment.start", "Experiment", exp.id);
    done();
    return experimentTypes[type].auto ? `Started and applied to ${exp.path}. It will be evaluated after ${exp.evalDays} days (+ data lag).` : `Recorded. This type is not applied automatically — make the change yourself, then it is measured from today.`;
  });
}

export async function evaluateExp(_p: Res, fd: FormData): Promise<Res> {
  return guard("growth.manage", async () => {
    const r = await evaluateExperiment(str(fd, "id"), true);
    done();
    return r ? `Evaluated: ${r.primary.verdict}${r.early ? " (early, window not complete — treat as provisional)" : ""}.` : "Not running.";
  });
}

export async function rollbackExp(_p: Res, fd: FormData): Promise<Res> {
  return guard("growth.manage", async (u) => {
    await rollbackExperiment(str(fd, "id"), u.email);
    await audit(u, "growth.experiment.rollback", "Experiment", str(fd, "id"));
    done();
    return "Rolled back. The original has been restored.";
  });
}

/** Turns an article-refresh proposal into a normal approval-gated action. */
export async function proposeArticleRefresh(_p: Res, fd: FormData): Promise<Res> {
  return guard("growth.manage", async (u) => {
    const slug = str(fd, "slug");
    const existing = await db().seoAction.findFirst({ where: { kind: "refresh_article", path: `/blog/${slug}`, status: { in: ["PROPOSED", "PREPARED", "APPROVED"] } } });
    if (existing) throw new Error("A refresh proposal for this article is already waiting in the action queue.");
    const review = await db().articleReview.findUnique({ where: { slug } });
    const queries = (((review?.findings as { code: string; detail?: string[] }[] | undefined) ?? []).find((f) => f.code === "QUERY_GAP")?.detail ?? []).slice(0, 8);
    const r = await proposeRefresh(slug, queries);
    const a = await db().seoAction.create({ data: {
      kind: "refresh_article", title: `Refresh article: ${r.revised.title}`.slice(0, 200), path: `/blog/${slug}`, reason: `Content review found issues (score ${review?.score ?? "n/a"}/100).`, origin: "manual", basis: "rule",
      evidence: { findings: review?.findings ?? [], queries } as never, impact: { label: "Better answers to real queries", estimate: null, unit: "", basis: "rule", note: "Estimated effect is not quantified; it is measured after execution." } as never,
      priority: 40, confidence: "MEDIUM", confidenceWhy: "Based on deterministic content checks, not a traffic forecast.", difficulty: "MEDIUM", risk: "MEDIUM",
      solution: "Replace the article with the revised version (existing content preserved). Full revision history; one-click rollback.", payload: { revised: r.revised, revisedValidation: r.validation, preparedBy: u.email } as never,
      validation: r.validation as never, status: "PREPARED", successMetric: { metric: "clicks", windowDays: 28, scope: { path: `/blog/${slug}` } } as never, dedupeKey: `refresh_article:${slug}#${Date.now()}`,
    } });
    await audit(u, "growth.refresh.propose", "SeoAction", a.id);
    done();
    return "Revision generated. Review the diff in the action queue, then approve and execute.";
  });
}

export async function restoreArticle(_p: Res, fd: FormData): Promise<Res> {
  return guard("content.publish", async (u) => {
    await restoreRevision(str(fd, "articleId"), Number(str(fd, "version")), u.email);
    await audit(u, "growth.article.restore", "Article", str(fd, "articleId"), { version: str(fd, "version") });
    done();
    return `Restored to version ${str(fd, "version")} (saved as a new revision).`;
  });
}

export async function addCompetitorAction(_p: Res, fd: FormData): Promise<Res> {
  return guard("growth.manage", async (u) => {
    const c = await addCompetitor(str(fd, "domain"), str(fd, "label") || undefined);
    await audit(u, "growth.competitor.add", "Competitor", c.id, { domain: c.domain });
    done();
    return `${c.domain} added. Run a crawl to read its public sitemap.`;
  });
}

export async function crawlCompetitorAction(_p: Res, fd: FormData): Promise<Res> {
  return guard("growth.manage", async () => {
    const lines: string[] = [];
    await crawlCompetitor(str(fd, "id"), (m) => lines.push(m));
    await analyseCompetitors((m) => lines.push(m)).catch((e) => lines.push(`Analysis skipped: ${e instanceof Error ? e.message : e}`));
    done();
    return lines.join(" · ");
  });
}

export async function removeCompetitor(_p: Res, fd: FormData): Promise<Res> {
  return guard("growth.manage", async (u) => {
    await db().competitor.update({ where: { id: str(fd, "id") }, data: { active: false } });
    await audit(u, "growth.competitor.remove", "Competitor", str(fd, "id"));
    done();
    return "Competitor monitoring stopped.";
  });
}

export async function setLeadStatus(_p: Res, fd: FormData): Promise<Res> {
  return guard("growth.manage", async (u) => {
    const status = str(fd, "status");
    if (!["NEW", "COUNSELLING", "QUALIFIED", "REGISTERED", "ADMITTED", "LOST"].includes(status)) throw new Error("Unknown status.");
    const ref = str(fd, "ref").toUpperCase();
    const n = await db().lead.updateMany({ where: { ref }, data: { status } });
    if (!n.count) throw new Error(`No enquiry with reference ${ref}.`);
    await audit(u, "growth.lead.status", "Lead", ref, { status });
    done();
    return `${ref} marked ${status}.`;
  });
}

/** Changing the autonomy level is an administrator-only decision. */
export async function saveAutonomySettings(_p: Res, fd: FormData): Promise<Res> {
  return guard("settings.automation", async (u) => {
    const mode = Number(str(fd, "mode")) as Mode;
    if (![1, 2, 3].includes(mode)) throw new Error("Choose a mode.");
    const autoKinds = AUTO_ELIGIBLE.map((a) => a.kind).filter((k) => fd.get(`auto_${k}`) === "on" && !NEVER_AUTO.has(k));
    const n = (k: string, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(Number(str(fd, k)) || lo)));
    const next = { mode, autoKinds: mode === 3 ? autoKinds : [], maxAutoPerDay: n("maxAutoPerDay", 0, 20), maxLlmPerRun: n("maxLlmPerRun", 0, 40), newActionsPerRun: n("newActionsPerRun", 1, 40), measureDays: n("measureDays", 14, 90) };
    await saveAutonomy(next);
    await audit(u, "growth.autonomy", "Setting", "autonomy", next);
    done();
    return `Saved. ${stages.length}-stage loop now runs in Mode ${mode}.`;
  });
}
