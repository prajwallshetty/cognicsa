import Link from "next/link";
import type { SeoAction } from "@/generated/prisma/client";
import { allPosts } from "@/lib/academy/content/blog";
import { sectionsToText } from "@/lib/seo/article-text";
import { diffLines } from "@/lib/services/growth/diff";
import { ActionForm, Submit } from "@/components/admin/forms";
import { Badge, Panel, fieldCls, labelCls } from "@/components/admin/ui";
import { decision, editPayload, execute, prepare, rollback } from "./actions";

const tabs = [
  ["/admin/seo/growth", "Dashboard"], ["/admin/seo/growth/queue", "Action queue"], ["/admin/seo/growth/experiments", "Experiments"],
  ["/admin/seo/growth/refresh", "Content refresh"], ["/admin/seo/growth/competitors", "Competitors"], ["/admin/seo/growth/settings", "Autonomy & limits"],
] as const;

export function GrowthTabs({ current }: { current: string }) {
  return (
    <nav aria-label="Growth engine" className="mb-5 flex flex-wrap gap-1.5">
      {tabs.map(([href, label]) => <Link key={href} href={href} aria-current={href === current ? "page" : undefined} className={`rounded-full px-3.5 py-1.5 text-sm ${href === current ? "bg-navy-900 text-white" : "border border-line bg-white text-muted hover:text-navy-900"}`}>{label}</Link>)}
    </nav>
  );
}

export const basisTone = { measured: "ok", "third-party": "info", ai: "warn", rule: "muted", assumption: "muted" } as const;
export const basisLabel = (b: string) => (b === "measured" ? "Measured data" : b === "third-party" ? "Third-party estimate" : b === "ai" ? "AI recommendation" : b === "rule" ? "Rule-based check" : "Assumption");
export const statusTone = { PROPOSED: "info", PREPARED: "info", APPROVED: "warn", REJECTED: "muted", POSTPONED: "muted", EXECUTED: "warn", MEASURED: "ok", FAILED: "bad" } as const;
export const levelTone = (l: string) => (l === "HIGH" ? "ok" : l === "MEDIUM" ? "info" : "muted") as "ok" | "info" | "muted";
export const verdictTone = (v?: string) => (v === "IMPROVED" ? "ok" : v === "WORSENED" ? "bad" : v === "NO_CHANGE" ? "muted" : "warn") as "ok" | "bad" | "muted" | "warn";
export const fmt = (n: number | null | undefined, d = 0) => (n == null ? "—" : n.toLocaleString("en-IN", { maximumFractionDigits: d }));
export const pct = (x: number | null | undefined) => (x == null ? "—" : `${x >= 0 ? "+" : ""}${(x * 100).toFixed(0)}%`);

type Pay = Record<string, unknown>;
type Eff = { metric: string; before: number; after: number; controlBefore: number; controlAfter: number; expected: number; relativeEffect: number | null; verdict: string; confounders: string[]; notes: string[] };

export function OutcomeBox({ o }: { o: Eff }) {
  return (
    <div className="mt-3 rounded-[10px] border border-line bg-mist p-3 text-sm">
      <p className="flex flex-wrap items-center gap-2"><Badge tone={verdictTone(o.verdict)}>{o.verdict.replace("_", " ")}</Badge><span className="text-muted">{o.metric}: {fmt(o.before, 2)} → {fmt(o.after, 2)} (expected without change: {fmt(o.expected, 2)}; rest of site {pct(o.controlBefore ? o.controlAfter / o.controlBefore - 1 : null)})</span></p>
      {o.confounders?.length > 0 && <p className="mt-2 text-[#9a6200]"><strong>Other changes at the same time:</strong> {o.confounders.join(" · ")}</p>}
      <ul className="mt-2 list-disc space-y-0.5 pl-5 text-xs text-muted">{o.notes?.map((n, i) => <li key={i}>{n}</li>)}</ul>
    </div>
  );
}

export async function RefreshDiff({ path, revised }: { path: string | null; revised: { title: string; intro: string; sections: never; changes?: string[] } }) {
  const slug = path?.startsWith("/blog/") ? path.slice(6) : null;
  const post = slug ? (await allPosts()).find((p) => p.slug === slug) : null;
  if (!post) return null;
  const a = `# ${post.title}\n${post.intro}\n\n${sectionsToText(post.sections)}`, b = `# ${revised.title}\n${revised.intro}\n\n${sectionsToText(revised.sections)}`;
  const lines = diffLines(a, b);
  const changed = lines.filter((l) => l.t !== "same").length;
  return (
    <details className="mt-3 rounded-[10px] border border-line">
      <summary className="cursor-pointer px-3 py-2 text-sm font-medium">Review the revision ({changed} changed lines) — green added, red removed</summary>
      {revised.changes?.length ? <ul className="list-disc space-y-0.5 px-8 py-2 text-sm text-muted">{revised.changes.map((c, i) => <li key={i}>{c}</li>)}</ul> : null}
      <pre className="max-h-96 overflow-auto border-t border-line p-3 text-xs leading-relaxed whitespace-pre-wrap">{lines.filter((l, i) => l.t !== "same" || lines.slice(Math.max(0, i - 1), i + 2).some((x) => x.t !== "same")).map((l, i) => <span key={i} className={l.t === "add" ? "block bg-[#e7f6ee]" : l.t === "del" ? "block bg-[#fdecec] line-through decoration-danger/40" : "block text-subtle"}>{l.t === "add" ? "+ " : l.t === "del" ? "− " : "  "}{l.s}{"\n"}</span>)}</pre>
    </details>
  );
}

const evKeys = (e: unknown): [string, string][] => {
  if (!e || typeof e !== "object") return [];
  return Object.entries(e as Record<string, unknown>).filter(([, v]) => v != null && typeof v !== "object" || (Array.isArray(v) && v.length && typeof v[0] !== "object")).slice(0, 10).map(([k, v]) => [k.replace(/([A-Z])/g, " $1").toLowerCase(), Array.isArray(v) ? v.slice(0, 6).join(", ") : typeof v === "number" ? fmt(v, 2) : String(v)]);
};

export async function ActionCard({ a, canManage, canPublish }: { a: SeoAction; canManage: boolean; canPublish?: boolean }) {
  const p = (a.payload ?? {}) as Pay;
  const impact = a.impact as { label?: string; estimate?: number | null; unit?: string; basis?: string; note?: string } | null;
  const v = a.validation as { ok?: boolean; problems?: string[] } | null;
  const sm = a.successMetric as { metric: string; windowDays: number; scope: { path?: string; query?: string } };
  const open = ["PROPOSED", "PREPARED", "POSTPONED", "APPROVED"].includes(a.status);
  const hasText = Boolean(p.proposedTitle || p.proposedDescription);
  const id = <input type="hidden" name="id" value={a.id} />;
  return (
    <article className="rounded-[var(--radius-lg)] border border-line bg-white p-5" aria-label={a.title} data-action-kind={a.kind} data-status={a.status}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-display text-base font-semibold">{a.title}</h3>
          {a.path && <p className="mt-0.5 text-xs break-all text-muted">URL: {a.path}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone={statusTone[a.status]}>{a.status}</Badge><Badge tone="muted">Priority {a.priority}</Badge>
          <Badge tone={basisTone[a.basis as keyof typeof basisTone] ?? "muted"}>{basisLabel(a.basis)}</Badge>
        </div>
      </header>
      <p className="mt-3 text-sm"><strong>Why:</strong> {a.reason}</p>
      <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        <div><dt className="inline text-muted">Estimated impact: </dt><dd className="inline">{impact?.label ?? "—"}{impact?.estimate != null ? ` (~${fmt(impact.estimate)} ${impact.unit ?? ""})` : ""}{impact?.basis ? <span className="text-subtle"> · {impact.basis}</span> : null}</dd></div>
        <div><dt className="inline text-muted">Confidence: </dt><dd className="inline"><Badge tone={levelTone(a.confidence)}>{a.confidence}</Badge> <span className="text-xs text-muted">{a.confidenceWhy}</span></dd></div>
        <div><dt className="inline text-muted">Difficulty / risk: </dt><dd className="inline">{a.difficulty.toLowerCase()} / {a.risk.toLowerCase()}</dd></div>
        <div><dt className="inline text-muted">Approval: </dt><dd className="inline">{a.requiresApproval ? "Required before anything changes" : "Not required"}</dd></div>
        <div className="sm:col-span-2"><dt className="inline text-muted">Success metric: </dt><dd className="inline">{sm.metric} {sm.scope.query ? `for “${sm.scope.query}” ` : ""}{sm.scope.path ? `on ${sm.scope.path} ` : ""}over {sm.windowDays} days after execution, compared with the rest of the site</dd></div>
      </dl>
      {impact?.note && <p className="mt-2 text-xs text-muted">{impact.note}</p>}
      <p className="mt-3 text-sm"><strong>Suggested solution:</strong> {a.solution}</p>
      <details className="mt-3 text-sm"><summary className="cursor-pointer text-muted">Supporting data</summary>
        <dl className="mt-2 grid gap-x-6 gap-y-1 sm:grid-cols-2">{evKeys(a.evidence).map(([k, val]) => <div key={k}><dt className="inline text-muted capitalize">{k}: </dt><dd className="inline break-words">{val}</dd></div>)}</dl>
      </details>

      {Array.isArray(p.recommendation) && <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">{(p.recommendation as string[]).map((r, i) => <li key={i}>{r}</li>)}</ul>}
      {typeof p.topic === "string" && <p className="mt-3 text-sm"><strong>Planned article:</strong> {p.topic}</p>}
      {Boolean(p.revised) && <RefreshDiff path={a.path} revised={p.revised as never} />}
      {v && !v.ok && <ul role="alert" className="mt-3 list-disc rounded-[10px] bg-[#fdecec] py-2 pr-3 pl-8 text-sm text-danger">{v.problems?.map((x, i) => <li key={i}>{x}</li>)}</ul>}
      {a.error && <p role="alert" className="mt-3 text-sm text-danger">Last error: {a.error}</p>}
      {typeof p.executionNote === "string" && <p className="mt-3 text-sm text-success">{p.executionNote}</p>}
      {a.outcome ? <OutcomeBox o={a.outcome as unknown as Eff} /> : null}
      {a.status === "EXECUTED" && a.measureAt && <p className="mt-2 text-xs text-muted">Result will be measured on {a.measureAt.toISOString().slice(0, 10)} (after the window and Search Console’s reporting lag).</p>}
      {a.status === "POSTPONED" && a.postponedUntil && <p className="mt-2 text-xs text-muted">Postponed until {a.postponedUntil.toISOString().slice(0, 10)}.</p>}

      {canManage && open && hasText && (
        <ActionForm action={editPayload} className="mt-4 space-y-2 rounded-[10px] border border-line p-3">
          {id}
          <div><label className={labelCls} htmlFor={`t-${a.id}`}>Proposed title (edit before approving)</label><input id={`t-${a.id}`} name="proposedTitle" defaultValue={String(p.proposedTitle ?? "")} className={fieldCls} /></div>
          <div><label className={labelCls} htmlFor={`d-${a.id}`}>Proposed meta description</label><textarea id={`d-${a.id}`} name="proposedDescription" rows={2} defaultValue={String(p.proposedDescription ?? "")} className={`${fieldCls} h-auto py-2`} /></div>
          <Submit variant="secondary">Save edits &amp; re-validate</Submit>
        </ActionForm>
      )}

      {canManage && (
        <div className="mt-4 flex flex-wrap items-start gap-2">
          {["PROPOSED", "PREPARED"].includes(a.status) && !["apply_links", "missing_links", "technical", "cannibalisation"].includes(a.kind) && <ActionForm action={prepare}>{id}<Submit variant="secondary" pendingText="Generating…">{v ? "Regenerate" : "Generate / prepare"}</Submit></ActionForm>}
          {["PROPOSED", "PREPARED", "POSTPONED"].includes(a.status) && <ActionForm action={decision}>{id}<input type="hidden" name="decision" value="approve" /><Submit>Approve</Submit></ActionForm>}
          {open && a.status !== "APPROVED" && <ActionForm action={decision} className="flex items-center gap-2">{id}<input type="hidden" name="decision" value="postpone" /><input type="hidden" name="days" value="14" /><Submit variant="secondary">Postpone 14 days</Submit></ActionForm>}
          {open && <ActionForm action={decision}>{id}<input type="hidden" name="decision" value="reject" /><Submit variant="danger">Reject</Submit></ActionForm>}
          {a.status === "APPROVED" && <ActionForm action={execute}>{id}<Submit pendingText="Executing…">Execute now</Submit></ActionForm>}
          {["EXECUTED", "MEASURED"].includes(a.status) && !(p as { rolledBack?: boolean }).rolledBack && (p.experimentId || p.appliedIds || p.refreshed) ? <ActionForm action={rollback}>{id}<Submit variant="danger">Roll back</Submit></ActionForm> : null}
        </div>
      )}
      {a.kind === "refresh_article" && !canPublish && canManage && a.status === "APPROVED" && <p className="mt-2 text-xs text-muted">Executing changes a live article.</p>}
    </article>
  );
}

export { Panel };
