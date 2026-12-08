import "server-only";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { db } from "@/lib/prisma";
import { site } from "@/lib/site";
import { quotaOverview } from "@/lib/integrations/ai/quota";
import { ai } from "@/lib/integrations/ai/orchestrator";
import { quotaOverviewLabel } from "./agents";

/** "real" = counted from stored data; "unavailable" = a source is missing (stated why); "recommendation" = guidance, not a measurement. */
export type Basis = "real" | "unavailable" | "recommendation";
export type Section = { title: string; basis: Basis; lines: string[]; table?: { head: string[]; rows: string[][] } };
export type OpsReport = { ops: true; kind: "daily" | "weekly" | "executive"; title: string; generatedAt: string; period: { from: string; to: string }; sections: Section[]; narrative?: { text: string; provider: string; note: string } | null };

const d10 = (d: Date) => d.toISOString().slice(0, 10);
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const NA = (why: string): string[] => [`Not available: ${why}`];
const pct = (a: number, b: number) => (b ? `${(((a - b) / b) * 100).toFixed(0)}%` : "n/a");

async function gather(from: Date, to: Date) {
  const span = to.getTime() - from.getTime(), pFrom = new Date(from.getTime() - span), pTo = new Date(from.getTime() - 1);
  const [jobs, usage, kwTotal, kwNew, kwArch, kwBySource, auditRuns, drafts, plansOpen, inReview, pendingProps, pendingLinks, pendingActions, gsc, gscPrev, ga, topQ, topP, comp, compPages, articlesPub, automations, kwDup] = await Promise.all([
    db().job.groupBy({ by: ["type", "status"], where: { createdAt: { gte: from, lte: to } }, _count: true }),
    db().aiUsage.groupBy({ by: ["provider", "status"], where: { createdAt: { gte: from, lte: to } }, _count: true, _sum: { inputTokens: true, outputTokens: true, credits: true } }),
    db().keyword.count({ where: { status: { notIn: ["IGNORED", "ARCHIVED"] } } }),
    db().keyword.count({ where: { createdAt: { gte: from, lte: to } } }),
    db().keyword.count({ where: { archivedAt: { gte: from, lte: to } } }),
    db().keyword.groupBy({ by: ["source"], where: { createdAt: { gte: from, lte: to } }, _count: true }),
    db().auditRun.findMany({ where: { status: "DONE" }, orderBy: { startedAt: "desc" }, take: 2, include: { issues: { select: { severity: true, code: true } } } }),
    db().article.count({ where: { source: "AI", createdAt: { gte: from, lte: to } } }),
    db().contentPlan.count({ where: { status: "PLANNED" } }),
    db().article.count({ where: { status: "IN_REVIEW" } }),
    db().seoProposal.count({ where: { status: "PENDING" } }),
    db().linkSuggestion.count({ where: { status: "PENDING" } }),
    db().seoAction.count({ where: { status: "PROPOSED" } }).catch(() => 0),
    db().gscDaily.findMany({ where: { date: { gte: from, lte: to } } }),
    db().gscDaily.findMany({ where: { date: { gte: pFrom, lte: pTo } } }),
    db().ga4Daily.findMany({ where: { date: { gte: from, lte: to } } }),
    db().gscRow.groupBy({ by: ["query"], where: { date: { gte: from, lte: to } }, _sum: { clicks: true, impressions: true }, _avg: { position: true }, orderBy: { _sum: { clicks: "desc" } }, take: 10 }),
    db().gscRow.groupBy({ by: ["page"], where: { date: { gte: from, lte: to } }, _sum: { clicks: true, impressions: true }, _avg: { position: true }, orderBy: { _sum: { clicks: "desc" } }, take: 10 }),
    db().competitor.count({ where: { active: true } }),
    db().competitorPage.count(),
    db().article.count({ where: { status: "PUBLISHED", publishedAt: { gte: from, lte: to } } }),
    db().automation.findMany(),
    db().keyword.count({ where: { duplicateOfId: { not: null } } }),
  ]);
  return { jobs, usage, kwTotal, kwNew, kwArch, kwBySource, auditRuns, drafts, plansOpen, inReview, pendingProps, pendingLinks, pendingActions, gsc, gscPrev, ga, topQ, topP, comp, compPages, articlesPub, automations, kwDup, pFrom, pTo };
}
type G = Awaited<ReturnType<typeof gather>>;

const jobCounts = (g: G) => {
  const n = (s: string) => sum(g.jobs.filter((j) => j.status === s).map((j) => j._count));
  return { ok: n("SUCCEEDED"), failed: n("DEAD") + n("FAILED"), queued: n("QUEUED"), running: n("RUNNING"), total: sum(g.jobs.map((j) => j._count)) };
};

function sections(g: G, kind: OpsReport["kind"], failedList: string[], quota: Awaited<ReturnType<typeof quotaOverview>>): Section[] {
  const j = jobCounts(g);
  const out: Section[] = [];
  out.push({ title: "Automation executions", basis: "real", lines: [`${j.total} jobs in the period: ${j.ok} succeeded, ${j.failed} failed permanently, ${j.queued} waiting, ${j.running} running.`, ...(failedList.length ? failedList : ["No permanently failed jobs."])] });
  const sc = g.gsc.length ? { clicks: sum(g.gsc.map((x) => x.clicks)), impr: sum(g.gsc.map((x) => x.impressions)) } : null;
  const prev = g.gscPrev.length ? { clicks: sum(g.gscPrev.map((x) => x.clicks)), impr: sum(g.gscPrev.map((x) => x.impressions)) } : null;
  if (kind !== "daily") {
    out.push(sc ? { title: "Organic search performance (Search Console)", basis: "real", lines: [`Clicks ${sc.clicks}${prev ? ` (${pct(sc.clicks, prev.clicks)} vs previous period)` : ""}, impressions ${sc.impr}${prev ? ` (${pct(sc.impr, prev.impr)})` : ""}, CTR ${sc.impr ? ((sc.clicks / sc.impr) * 100).toFixed(2) : "0.00"}%, average position ${(sum(g.gsc.map((x) => x.position * x.impressions)) / Math.max(1, sc.impr)).toFixed(1)}.`] } : { title: "Organic search performance (Search Console)", basis: "unavailable", lines: NA("no Search Console data has been synchronised for this period (connect Google and run the Search Console sync).") });
    out.push(g.topQ.length ? { title: "Top queries", basis: "real", lines: [], table: { head: ["Query", "Clicks", "Impressions", "Avg position"], rows: g.topQ.map((q) => [q.query, String(q._sum.clicks ?? 0), String(q._sum.impressions ?? 0), (q._avg.position ?? 0).toFixed(1)]) } } : { title: "Top queries", basis: "unavailable", lines: NA("no query-level Search Console data.") });
    out.push(g.topP.length ? { title: "Top landing pages", basis: "real", lines: [], table: { head: ["Page", "Clicks", "Impressions", "Avg position"], rows: g.topP.map((q) => [q.page, String(q._sum.clicks ?? 0), String(q._sum.impressions ?? 0), (q._avg.position ?? 0).toFixed(1)]) } } : { title: "Top landing pages", basis: "unavailable", lines: NA("no page-level Search Console data.") });
    out.push(g.ga.length ? { title: "Analytics (GA4)", basis: "real", lines: [`Sessions ${sum(g.ga.map((x) => x.sessions))}, organic sessions ${sum(g.ga.map((x) => x.organicSessions))}, key events ${sum(g.ga.map((x) => x.keyEvents))}.`] } : { title: "Analytics (GA4)", basis: "unavailable", lines: NA("GA4 is not connected or not synchronised for this period.") });
  }
  out.push({ title: "Keywords", basis: "real", lines: [`${g.kwTotal} active keywords tracked; ${g.kwNew} added in the period${g.kwBySource.length ? ` (${g.kwBySource.map((s) => `${s._count} ${s.source ?? "unspecified"}`).join(", ")})` : ""}; ${g.kwArch} archived (recoverable); ${g.kwDup} duplicates merged in total.`, "Search volume and difficulty are shown only when a connected metrics provider supplied them; opportunities from Search Console use real impressions and positions."] });
  const run = g.auditRuns[0], prevRun = g.auditRuns[1];
  const sev = (r?: (typeof g.auditRuns)[number]) => (r ? { critical: r.issues.filter((i) => i.severity === "CRITICAL").length, high: r.issues.filter((i) => i.severity === "HIGH").length, total: r.issues.length } : null);
  const s0 = sev(run), s1 = sev(prevRun);
  out.push(run ? { title: "Technical SEO", basis: "real", lines: [`Latest crawl ${d10(run.startedAt)}: ${run.pagesCrawled} pages, ${s0!.total} issues (${s0!.critical} critical, ${s0!.high} high).${s1 ? ` Previous crawl: ${s1.total} issues.` : ""}`] } : { title: "Technical SEO", basis: "unavailable", lines: NA("no site crawl has completed yet.") });
  out.push({ title: "Content", basis: "real", lines: [`${g.drafts} AI drafts created in the period, ${g.articlesPub} articles published, ${g.inReview} drafts waiting for review, ${g.plansOpen} planned topics not yet drafted. Nothing is published without approval.`] });
  out.push({ title: "Pending approvals", basis: "real", lines: [`${g.pendingProps} metadata proposals, ${g.pendingLinks} internal-link suggestions, ${g.inReview} article drafts, ${g.pendingActions} SEO Brain actions.`] });
  out.push({ title: "AI provider usage", basis: "real", lines: [], table: { head: ["Provider", "Calls OK", "Errors", "Rate-limited", "Cached", "Tokens (reported)", "Credits (reported)"], rows: ["groq", "gemini", "tavily"].map((p) => { const r = g.usage.filter((u) => u.provider === p); const c = (s: string) => sum(r.filter((u) => u.status === s).map((u) => u._count)); return [quotaOverviewLabel(p), String(c("OK")), String(c("ERROR")), String(c("RATE_LIMITED")), String(c("CACHED")), String(sum(r.map((u) => (u._sum.inputTokens ?? 0) + (u._sum.outputTokens ?? 0)))), p === "tavily" ? String(sum(r.map((u) => u._sum.credits ?? 0))) : "—"]; }) } });
  const blocked = quota.filter((q) => q.state?.blockedUntil && q.state.blockedUntil > new Date());
  out.push({ title: "Alerts", basis: "real", lines: [...(blocked.length ? blocked.map((q) => `${q.provider} is paused until ${q.state!.blockedUntil!.toISOString().slice(0, 16)} UTC: ${q.state!.blockReason}`) : []), ...(j.failed ? [`${j.failed} job(s) failed permanently.`] : []), ...(!blocked.length && !j.failed ? ["No active alerts."] : [])] });
  if (kind !== "daily") {
    out.push({ title: "Competitor intelligence", basis: "real", lines: [`${g.comp} competitors monitored, ${g.compPages} public pages on record. Public pages only; robots.txt is respected.`] });
    const stale = g.automations.filter((a) => a.enabled);
    out.push({ title: "Automation health", basis: "real", lines: [`${stale.length} of ${g.automations.length} automations are enabled.`] });
  }
  if (kind === "executive") {
    out.push({ title: "Risks and limitations", basis: "recommendation", lines: ["Rankings, traffic and indexing are never promised: figures above are measurements, not forecasts.", "Search volume and keyword difficulty require a connected metrics provider; without one they are blank, not estimated.", "AI output is a draft: facts, claims and statistics need human verification before publishing.", "Free-tier quotas can change; this app enforces its own conservative internal budgets."] });
  }
  const next: string[] = [];
  if (g.inReview) next.push(`Review ${g.inReview} article draft(s).`);
  if (g.pendingProps) next.push(`Decide ${g.pendingProps} metadata proposal(s).`);
  if (g.pendingLinks) next.push(`Review ${g.pendingLinks} internal-link suggestion(s).`);
  if (s0 && (s0.critical || s0.high)) next.push(`Fix ${s0.critical + s0.high} critical/high technical issue(s).`);
  if (!g.gsc.length) next.push("Connect and synchronise Google Search Console.");
  if (j.failed) next.push("Investigate failed jobs on the Automation page.");
  out.push({ title: kind === "weekly" ? "Next week's priorities" : kind === "executive" ? "Recommended next steps and next month's plan" : "Suggested next steps", basis: "recommendation", lines: next.length ? next : ["No urgent items."] });
  return out;
}

export async function buildOpsReport(kind: OpsReport["kind"], opts: { narrative?: boolean } = {}): Promise<OpsReport> {
  const to = new Date();
  const from = new Date(to.getTime() - (kind === "daily" ? 1 : kind === "weekly" ? 7 : 30) * 86_400_000);
  const g = await gather(from, to);
  const dead = await db().job.findMany({ where: { status: "DEAD", finishedAt: { gte: from } }, take: 10, orderBy: { finishedAt: "desc" } });
  const quota = await quotaOverview();
  const secs = sections(g, kind, dead.map((x) => `${x.type}: ${x.lastError?.slice(0, 160)}`), quota);
  const title = { daily: "Daily SEO report", weekly: "Weekly SEO performance report", executive: "Monthly executive SEO report" }[kind];
  let narrative: OpsReport["narrative"] = null;
  if (opts.narrative && kind !== "daily") {
    try {
      const r = await ai("report.final", `Write a short plain-English executive summary (max 160 words) of this SEO report for a business owner. Use ONLY the figures given. Do not predict rankings or traffic, do not invent causes, and say "not available" for missing data.\n${JSON.stringify(secs).slice(0, 7000)}`, { module: "reports", priority: "low" });
      narrative = { text: r.text.trim(), provider: r.provider, note: "AI-written summary of the stored figures below. The tables are the source of truth." };
    } catch { narrative = null; }
  }
  return { ops: true, kind, title, generatedAt: to.toISOString(), period: { from: d10(from), to: d10(to) }, sections: secs, narrative };
}

export const isOps = (d: unknown): d is OpsReport => Boolean(d && typeof d === "object" && (d as { ops?: boolean }).ops);

export function opsCsv(r: OpsReport): string {
  const q = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const rows: string[] = [["Report", "Section", "Basis", "Item", "Value"].map(q).join(",")];
  for (const s of r.sections) {
    for (const l of s.lines) rows.push([r.title, s.title, s.basis, "", l].map(q).join(","));
    if (s.table) for (const row of s.table.rows) rows.push([r.title, s.title, s.basis, row[0], s.table.head.slice(1).map((h, i) => `${h}: ${row[i + 1]}`).join("; ")].map(q).join(","));
  }
  return rows.join("\n");
}

export async function opsPdf(r: OpsReport): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  let page = pdf.addPage([595, 842]), y = 800;
  const clean = (t: string) => t.replace(/[^\x20-\x7E]/g, "?");
  const need = (h: number) => { if (y - h < 50) { page = pdf.addPage([595, 842]); y = 800; } };
  const wrap = (t: string, size: number, width: number, f = font) => { const out: string[] = []; let cur = ""; for (const w of clean(t).split(" ")) { if (f.widthOfTextAtSize(`${cur} ${w}`, size) > width && cur) { out.push(cur); cur = w; } else cur = cur ? `${cur} ${w}` : w; } if (cur) out.push(cur); return out; };
  const text = (t: string, size = 10, f = font, color = rgb(0.1, 0.1, 0.15), indent = 0) => { for (const l of wrap(t, size, 495 - indent, f)) { need(size + 4); page.drawText(l, { x: 50 + indent, y, size, font: f, color }); y -= size + 4; } };
  text(r.title, 18, bold); text(`${site.name} - ${r.period.from} to ${r.period.to} - generated ${r.generatedAt.slice(0, 16).replace("T", " ")} UTC`, 9, font, rgb(0.4, 0.4, 0.45)); y -= 8;
  if (r.narrative) { text("Summary", 12, bold); text(r.narrative.text, 10); text(`${r.narrative.note} (${r.narrative.provider})`, 8, font, rgb(0.4, 0.4, 0.45)); y -= 6; }
  for (const s of r.sections) {
    need(40); text(`${s.title}  [${s.basis}]`, 12, bold);
    for (const l of s.lines) text(l, 10, font, rgb(0.1, 0.1, 0.15), 8);
    if (s.table) for (const row of [s.table.head, ...s.table.rows]) text(row.join("  |  "), 9, row === s.table.head ? bold : font, rgb(0.1, 0.1, 0.15), 8);
    y -= 6;
  }
  return pdf.save();
}
