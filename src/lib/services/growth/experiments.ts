import "server-only";
import { db } from "@/lib/prisma";
import { inventory } from "@/lib/seo/inventory";
import { bust } from "./cache";
import { DAY, LAG_DAYS, measureEffect, type Effect, type Metric } from "./metrics";
import { currentOverride, setOverride } from "./overrides";

export const experimentTypes = {
  TITLE: { label: "SEO title", auto: true, metric: "ctr" as Metric },
  DESCRIPTION: { label: "Meta description", auto: true, metric: "ctr" as Metric },
  INTERNAL_LINK: { label: "Internal link", auto: true, metric: "impressions" as Metric },
  HEADING: { label: "Page heading", auto: false, metric: "clicks" as Metric },
  STRUCTURE: { label: "Content structure", auto: false, metric: "clicks" as Metric },
  CTA: { label: "CTA placement", auto: false, metric: "conversions" as Metric },
} as const;
export type ExperimentType = keyof typeof experimentTypes;

export async function startExperiment(a: { name: string; type: ExperimentType; path: string; variant: string; hypothesis?: string; evalDays?: number; actionId?: string; by: string; original?: string; startedAt?: Date }) {
  const def = experimentTypes[a.type];
  if (!def) throw new Error("Unknown experiment type.");
  if (!a.variant.trim()) throw new Error("The variant is empty.");
  const running = await db().experiment.findFirst({ where: { path: a.path, status: "RUNNING" } });
  if (running) throw new Error(`“${running.name}” is already running on ${a.path}. Finish or roll it back first (one experiment per page keeps results interpretable).`);
  const page = (await inventory()).find((p) => p.path === a.path);
  if (!page) throw new Error(`${a.path} is not a page of this site.`);
  const evalDays = Math.min(90, Math.max(14, a.evalDays ?? 28));
  let original = a.original ?? "";
  const baseline: Record<string, unknown> = {};

  if (a.type === "TITLE" || a.type === "DESCRIPTION") {
    const field = a.type === "TITLE" ? "title" : "description";
    const ov = await currentOverride(a.path);
    original = ov[field] ?? (field === "title" ? page.title : page.description);
    baseline.hadOverride = ov[field] != null;
    if (original === a.variant) throw new Error("The variant is identical to the current text.");
    await setOverride(a.path, { [field]: a.variant }, a.by, `Experiment: ${a.name}`);
  } else if (a.type === "INTERNAL_LINK") {
    const v = JSON.parse(a.variant) as { to: string; anchor: string };
    if (!page.text.toLowerCase().includes(v.anchor.toLowerCase())) throw new Error("The anchor text does not appear in the page, so the link cannot be placed.");
    const s = await db().linkSuggestion.upsert({ where: { fromPath_toPath_anchor: { fromPath: a.path, toPath: v.to, anchor: v.anchor } }, create: { fromPath: a.path, toPath: v.to, anchor: v.anchor, status: "APPROVED", decidedBy: a.by, reason: `Experiment: ${a.name}` }, update: { status: "APPROVED", decidedBy: a.by } });
    baseline.linkId = s.id;
    original = "(no link)";
    bust("links");
  } else if (!original) throw new Error("Describe the original version.");

  const exp = await db().experiment.create({ data: { name: a.name, type: a.type, path: a.path, original, variant: a.variant, hypothesis: a.hypothesis, status: "RUNNING", autoApplied: def.auto, startedAt: a.startedAt ?? new Date(), evalDays, baseline: baseline as never, actionId: a.actionId, createdBy: a.by } });
  return exp;
}

export async function rollbackExperiment(id: string, by: string) {
  const e = await db().experiment.findUniqueOrThrow({ where: { id } });
  if (e.status === "ROLLED_BACK") throw new Error("Already rolled back.");
  const base = (e.baseline ?? {}) as { hadOverride?: boolean; linkId?: string };
  if (e.type === "TITLE" || e.type === "DESCRIPTION") {
    const field = e.type === "TITLE" ? "title" : "description";
    await setOverride(e.path, { [field]: base.hadOverride ? e.original : null }, by, `Rollback: ${e.name}`);
  } else if (e.type === "INTERNAL_LINK" && base.linkId) {
    await db().linkSuggestion.update({ where: { id: base.linkId }, data: { status: "REJECTED", decidedBy: by } });
    bust("links");
  }
  await db().experiment.update({ where: { id }, data: { status: "ROLLED_BACK", endedAt: new Date() } });
}

export type ExperimentResults = { primary: Effect; secondary: Effect[]; evaluatedAt: string; early: boolean };

/** Evaluates a running experiment once its evaluation window (plus Search Console lag) has passed. */
export async function evaluateExperiment(id: string, force = false) {
  const e = await db().experiment.findUniqueOrThrow({ where: { id } });
  if (e.status !== "RUNNING" || !e.startedAt) return null;
  const ready = e.startedAt.getTime() + (e.evalDays + LAG_DAYS) * DAY <= Date.now();
  if (!ready && !force) return null;
  const metric = experimentTypes[e.type as ExperimentType].metric;
  const scope = { path: e.path };
  const primary = await measureEffect({ metric, scope, start: e.startedAt, days: e.evalDays, ignoreExperimentId: e.id, ignoreActionId: e.actionId ?? undefined });
  const secondary = await Promise.all((["clicks", "impressions", "position"] as Metric[]).filter((m) => m !== metric).map((m) => measureEffect({ metric: m, scope, start: e.startedAt!, days: e.evalDays, ignoreExperimentId: e.id, ignoreActionId: e.actionId ?? undefined })));
  const results: ExperimentResults = { primary, secondary, evaluatedAt: new Date().toISOString(), early: !ready };
  await db().experiment.update({ where: { id }, data: { results: results as never, status: "COMPLETED", endedAt: new Date() } });
  return results;
}
