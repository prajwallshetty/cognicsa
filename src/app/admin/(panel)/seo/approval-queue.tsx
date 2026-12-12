"use client";

import { useActionState } from "react";
import Link from "next/link";
import { CheckCircle2, Send, XCircle, ExternalLink } from "lucide-react";
import {
  approveDraftAction,
  publishDraftAction,
  rejectDraftAction,
  batchApproveAction,
  saveQuickSettingsAction,
} from "./campaign-actions";
import { Badge, fieldCls } from "@/components/admin/ui";

export interface PendingArticleRow {
  id: string;
  slug: string;
  title: string;
  status: string;
  source: string;
  targetKeyword: string | null;
  pillar: string;
  qualityScore: number | null;
  qualityPassed: boolean | null;
}

export interface PendingProposalRow {
  id: string;
  path: string;
  field: string;
  proposed: string;
  rationale: string | null;
}

const pillarLabel = (p: string) =>
  p === "academy" ? "Academy" : p === "software_embedded" ? "Software & Embedded" : "Industrial AI";

export function ApprovalQueue({
  articles,
  proposals,
  canPublish,
}: {
  articles: PendingArticleRow[];
  proposals: PendingProposalRow[];
  canPublish: boolean;
}) {
  const [approveState, approveAct, isApproving] = useActionState(approveDraftAction, null);
  const [publishState, publishAct, isPublishing] = useActionState(publishDraftAction, null);
  const [rejectState, rejectAct, isRejecting] = useActionState(rejectDraftAction, null);
  const [batchState, batchAct, isBatching] = useActionState(batchApproveAction, null);

  const feedback =
    batchState?.error || approveState?.error || publishState?.error || rejectState?.error ||
    batchState?.ok || approveState?.ok || publishState?.ok || rejectState?.ok;
  const isError = Boolean(batchState?.error || approveState?.error || publishState?.error || rejectState?.error);

  const batchableArticles = articles.filter((a) => ["DRAFT", "IN_REVIEW"].includes(a.status) && a.qualityPassed !== false);
  const hasBatch = canPublish && (batchableArticles.length > 0 || proposals.length > 0);

  if (!articles.length && !proposals.length) {
    return (
      <p className="text-sm text-muted">
        No drafts or SEO fix proposals are awaiting approval. Click <strong>START SEO AUTOMATION</strong> to generate new reviewed drafts.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {feedback && (
        <p
          role={isError ? "alert" : "status"}
          className={`rounded-[10px] border px-3 py-2 text-sm ${
            isError ? "border-[#f5c2c2] bg-[#fdecec] text-danger" : "border-[#b8e2cb] bg-[#e7f6ee] text-[#0c5d37]"
          }`}
        >
          {feedback}
        </p>
      )}

      {hasBatch && (
        <form action={batchAct} className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-line bg-mist/60 px-3.5 py-2.5">
          {batchableArticles.map((a) => (
            <input key={a.id} type="hidden" name="articleIds" value={a.id} />
          ))}
          {proposals.map((p) => (
            <input key={p.id} type="hidden" name="proposalIds" value={p.id} />
          ))}
          <span className="text-xs text-muted">
            Ready for batch approval:{" "}
            <strong className="text-navy-900">{batchableArticles.length}</strong> passing draft(s),{" "}
            <strong className="text-navy-900">{proposals.length}</strong> metadata proposal(s).
          </span>
          <button
            type="submit"
            disabled={isBatching}
            className="inline-flex h-8 items-center gap-1.5 rounded-[8px] bg-navy-900 px-3 text-xs font-medium text-white hover:bg-navy-900/90 disabled:opacity-60"
          >
            <CheckCircle2 className="size-3.5" aria-hidden />
            {isBatching ? "Approving..." : "Approve reviewed batch"}
          </button>
        </form>
      )}

      {articles.length > 0 && (
        <div className="divide-y divide-line rounded-[var(--radius-md)] border border-line">
          {articles.map((a) => (
            <div key={a.id} className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/admin/seo/content/${a.id}`} className="truncate text-sm font-semibold text-navy-900 hover:text-royal hover:underline">
                    {a.title}
                  </Link>
                  <Badge tone={a.status === "APPROVED" ? "ok" : "info"}>{a.status.replace("_", " ")}</Badge>
                  <Badge tone={a.pillar === "academy" ? "info" : "muted"}>{pillarLabel(a.pillar)}</Badge>
                  {a.qualityScore != null && (
                    <Badge tone={a.qualityPassed === false ? "bad" : "ok"}>
                      Quality {a.qualityScore}/100
                    </Badge>
                  )}
                </div>
                <p className="mt-1 text-xs text-muted">
                  Keyword: {a.targetKeyword ?? "—"} · Source: {a.source}
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <Link
                  href={`/admin/seo/content/${a.id}`}
                  className="inline-flex h-8 items-center gap-1 rounded-[8px] border border-line-strong bg-white px-2.5 text-xs font-medium text-navy-900 hover:bg-mist"
                >
                  <ExternalLink className="size-3" aria-hidden />
                  Review
                </Link>
                {canPublish && ["DRAFT", "IN_REVIEW"].includes(a.status) && (
                  <form action={approveAct}>
                    <input type="hidden" name="id" value={a.id} />
                    <button
                      type="submit"
                      disabled={isApproving}
                      className="inline-flex h-8 items-center gap-1 rounded-[8px] border border-[#b8e2cb] bg-[#e7f6ee] px-2.5 text-xs font-medium text-[#0c5d37] hover:bg-[#d7f0e2] disabled:opacity-60"
                    >
                      <CheckCircle2 className="size-3" aria-hidden />
                      Approve
                    </button>
                  </form>
                )}
                {canPublish && ["IN_REVIEW", "APPROVED"].includes(a.status) && (
                  <form action={publishAct}>
                    <input type="hidden" name="id" value={a.id} />
                    <button
                      type="submit"
                      disabled={isPublishing}
                      className="inline-flex h-8 items-center gap-1 rounded-[8px] bg-royal px-2.5 text-xs font-medium text-white hover:bg-royal/90 disabled:opacity-60"
                    >
                      <Send className="size-3" aria-hidden />
                      Publish
                    </button>
                  </form>
                )}
                {canPublish && (
                  <form action={rejectAct}>
                    <input type="hidden" name="id" value={a.id} />
                    <button
                      type="submit"
                      disabled={isRejecting}
                      className="inline-flex h-8 items-center gap-1 rounded-[8px] border border-[#f5c2c2] bg-white px-2.5 text-xs font-medium text-danger hover:bg-[#fdecec] disabled:opacity-60"
                    >
                      <XCircle className="size-3" aria-hidden />
                      Reject
                    </button>
                  </form>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {proposals.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">
            Pending Metadata Proposals ({proposals.length})
          </h3>
          <div className="divide-y divide-line rounded-[var(--radius-md)] border border-line">
            {proposals.slice(0, 8).map((p) => (
              <div key={p.id} className="flex flex-col gap-1.5 p-3 text-sm sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="font-mono text-xs text-royal">{p.path} · {p.field}</p>
                  <p className="mt-0.5 truncate font-medium text-navy-900">{p.proposed}</p>
                  {p.rationale && <p className="truncate text-xs text-muted">{p.rationale}</p>}
                </div>
                <Link href="/admin/seo/optimizer" className="shrink-0 text-xs font-medium text-royal hover:underline">
                  Review in Optimizer →
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function QuickDraftCapForm({ initialCap }: { initialCap: number }) {
  const [state, action, pending] = useActionState(saveQuickSettingsAction, null);
  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      <div>
        <label htmlFor="weeklyDrafts" className="mb-1 block text-xs font-medium text-muted">
          Max AI drafts per week
        </label>
        <input
          id="weeklyDrafts"
          name="weeklyDrafts"
          type="number"
          min={0}
          max={10}
          defaultValue={initialCap}
          className={`${fieldCls} w-28`}
        />
      </div>
      <button
        type="submit"
        disabled={pending}
        className="h-9 rounded-[10px] border border-line-strong bg-white px-3.5 text-xs font-semibold text-navy-900 hover:bg-mist disabled:opacity-60"
      >
        {pending ? "Saving..." : "Save limit"}
      </button>
      {state?.ok && <span className="text-xs text-success">{state.ok}</span>}
      {state?.error && <span className="text-xs text-danger">{state.error}</span>}
    </form>
  );
}
