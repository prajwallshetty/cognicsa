"use client";

import { useActionState, useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Play,
  Pause,
  XCircle,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Clock,
  SkipForward,
  RefreshCw,
  FileBarChart2,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import {
  startAutomationAction,
  pauseAutomationAction,
  cancelAutomationAction,
} from "./campaign-actions";
import { CAMPAIGN_STAGES } from "@/lib/seo/pillars";
import { Badge } from "@/components/admin/ui";

export interface SerializedTask {
  id: string;
  stepOrder: number;
  key: string;
  label: string;
  status: string;
  attempts: number;
  startedAt: string | null;
  finishedAt: string | null;
  error: string | null;
  output: Record<string, unknown> | null;
}

export interface SerializedLog {
  id: string;
  taskKey: string | null;
  level: string;
  message: string;
  createdAt: string;
}

export interface SerializedCampaign {
  id: string;
  name: string;
  status: string;
  currentStep: number;
  totalSteps: number;
  startedAt: string;
  finishedAt: string | null;
  reusedFromId: string | null;
  reportId: string | null;
  summary: Record<string, unknown> | null;
  providerSummary: { provider?: string | null; model?: string | null } | null;
  tasks: SerializedTask[];
  logs: SerializedLog[];
}

const statusTone = (status: string): "ok" | "warn" | "bad" | "info" | "muted" => {
  switch (status) {
    case "COMPLETED":
    case "SUCCEEDED":
      return "ok";
    case "RUNNING":
    case "QUEUED":
      return "info";
    case "PAUSED":
    case "SKIPPED":
      return "warn";
    case "FAILED":
    case "CANCELLED":
      return "bad";
    default:
      return "muted";
  }
};

function TaskIcon({ status }: { status: string }) {
  if (status === "SUCCEEDED") return <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden />;
  if (status === "RUNNING") return <Loader2 className="size-4 shrink-0 animate-spin text-royal" aria-hidden />;
  if (status === "FAILED") return <AlertCircle className="size-4 shrink-0 text-danger" aria-hidden />;
  if (status === "SKIPPED") return <SkipForward className="size-4 shrink-0 text-[#9a6200]" aria-hidden />;
  if (status === "PAUSED") return <Pause className="size-4 shrink-0 text-[#9a6200]" aria-hidden />;
  return <Clock className="size-4 shrink-0 text-subtle" aria-hidden />;
}

export function CampaignControl({
  initialCampaign,
  llmLabel,
}: {
  initialCampaign: SerializedCampaign | null;
  llmLabel: string;
}) {
  const router = useRouter();
  const [campaign, setCampaign] = useState<SerializedCampaign | null>(initialCampaign);
  const [showLogs, setShowLogs] = useState(false);

  const [startState, startFormAction, isStarting] = useActionState(startAutomationAction, null);
  const [pauseState, pauseFormAction, isPausing] = useActionState(pauseAutomationAction, null);
  const [cancelState, cancelFormAction, isCancelling] = useActionState(cancelAutomationAction, null);

  const fetchLatest = useCallback(async (id?: string) => {
    try {
      const url = id ? `/api/admin/seo/campaign?id=${encodeURIComponent(id)}` : "/api/admin/seo/campaign";
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      if (json.campaign) {
        setCampaign(json.campaign);
        if (!["RUNNING", "QUEUED"].includes(json.campaign.status)) {
          router.refresh();
        }
      }
    } catch {
      // Ignore transient network hiccup during polling
    }
  }, [router]);

  // Immediately poll when a new campaign starts
  useEffect(() => {
    const cid = (startState?.data as { campaignId?: string } | undefined)?.campaignId;
    if (!cid) return;
    const t = setTimeout(() => {
      void fetchLatest(cid);
    }, 0);
    return () => clearTimeout(t);
  }, [startState, fetchLatest]);

  // Live poll ONLY while campaign is genuinely running or queued
  const isActive = campaign?.status === "RUNNING" || campaign?.status === "QUEUED";
  const isPaused = campaign?.status === "PAUSED";

  useEffect(() => {
    if (!isActive || !campaign?.id) return;
    const timer = setInterval(() => {
      fetchLatest(campaign.id);
    }, 2500);
    return () => clearInterval(timer);
  }, [isActive, campaign?.id, fetchLatest]);

  const tasks = campaign?.tasks?.length
    ? campaign.tasks
    : CAMPAIGN_STAGES.map((s) => ({
        id: s.key,
        stepOrder: s.stepOrder,
        key: s.key,
        label: s.label,
        status: "PENDING",
        attempts: 0,
        startedAt: null,
        finishedAt: null,
        error: null,
        output: null,
      }));

  const doneCount = tasks.filter((t) => ["SUCCEEDED", "SKIPPED"].includes(t.status)).length;
  const pct = campaign ? Math.round((doneCount / Math.max(1, tasks.length)) * 100) : 0;

  const feedback = startState?.error || pauseState?.error || cancelState?.error || startState?.ok || pauseState?.ok || cancelState?.ok;
  const feedbackIsError = Boolean(startState?.error || pauseState?.error || cancelState?.error);

  return (
    <section className="rounded-[var(--radius-lg)] border border-line bg-white p-6 shadow-xs">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl font-bold tracking-tight text-navy-900 sm:text-3xl">
              COGNICSA SEO ENGINE
            </h1>
            {campaign && (
              <Badge tone={statusTone(campaign.status)}>
                {campaign.status}
              </Badge>
            )}
          </div>
          <p className="mt-1.5 max-w-2xl text-sm text-muted">
            One intelligent system to grow Cognicsa&apos;s organic visibility.
          </p>
          <p className="mt-2 text-xs text-subtle">
            Active LLM: <span className="font-medium text-navy-900">{llmLabel}</span>
            {campaign?.reusedFromId ? " · Research reuse enabled" : ""}
            {" · "}Human approval required before publishing
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!isActive && (
            <form action={startFormAction}>
              <input type="hidden" name="forceNew" value={isPaused ? "0" : "0"} />
              <button
                type="submit"
                disabled={isStarting}
                className="inline-flex h-12 items-center gap-2.5 rounded-[12px] bg-royal px-6 text-sm font-semibold tracking-wide text-white shadow-sm transition hover:bg-royal/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal/40 disabled:opacity-60"
              >
                {isStarting ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : (
                  <Play className="size-4 fill-current" aria-hidden />
                )}
                {isPaused ? "RESUME SEO AUTOMATION" : "START SEO AUTOMATION"}
              </button>
            </form>
          )}

          {isActive && campaign && (
            <>
              <form action={pauseFormAction}>
                <input type="hidden" name="campaignId" value={campaign.id} />
                <button
                  type="submit"
                  disabled={isPausing}
                  className="inline-flex h-11 items-center gap-2 rounded-[10px] border border-line-strong bg-white px-4 text-sm font-medium text-navy-900 hover:bg-mist disabled:opacity-60"
                >
                  <Pause className="size-4" aria-hidden />
                  Pause
                </button>
              </form>
              <form action={cancelFormAction}>
                <input type="hidden" name="campaignId" value={campaign.id} />
                <button
                  type="submit"
                  disabled={isCancelling}
                  className="inline-flex h-11 items-center gap-2 rounded-[10px] border border-[#f5c2c2] bg-[#fdecec] px-4 text-sm font-medium text-danger hover:bg-[#fbdada] disabled:opacity-60"
                >
                  <XCircle className="size-4" aria-hidden />
                  Cancel
                </button>
              </form>
            </>
          )}

          {isPaused && campaign && (
            <form action={startFormAction}>
              <input type="hidden" name="forceNew" value="1" />
              <button
                type="submit"
                disabled={isStarting}
                className="inline-flex h-11 items-center gap-2 rounded-[10px] border border-line-strong bg-white px-4 text-sm font-medium text-navy-900 hover:bg-mist disabled:opacity-60"
              >
                <RefreshCw className="size-4" aria-hidden />
                Start fresh run
              </button>
            </form>
          )}

          {campaign?.reportId && !isActive && (
            <Link
              href={`/admin/seo/reports/${campaign.reportId}`}
              className="inline-flex h-11 items-center gap-2 rounded-[10px] border border-line-strong bg-white px-4 text-sm font-medium text-navy-900 hover:bg-mist"
            >
              <FileBarChart2 className="size-4 text-royal" aria-hidden />
              Campaign report
            </Link>
          )}
        </div>
      </div>

      {feedback && (
        <p
          role={feedbackIsError ? "alert" : "status"}
          className={`mt-4 rounded-[10px] border px-3.5 py-2.5 text-sm ${
            feedbackIsError
              ? "border-[#f5c2c2] bg-[#fdecec] text-danger"
              : "border-[#b8e2cb] bg-[#e7f6ee] text-[#0c5d37]"
          }`}
        >
          {feedback}
        </p>
      )}

      {/* Real 12-stage execution progress */}
      <div className="mt-6 border-t border-line pt-5">
        <div className="mb-2 flex items-center justify-between text-xs text-muted">
          <span className="font-medium text-navy-900">
            {campaign
              ? `${campaign.name} — ${doneCount} of ${tasks.length} stages processed`
              : "12-stage workflow ready to run"}
          </span>
          <span>{campaign ? `${pct}%` : "Idle"}</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-cloud">
          <div
            className="h-full rounded-full bg-royal transition-all duration-300"
            style={{ width: `${campaign ? pct : 0}%` }}
          />
        </div>

        <ol className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {tasks.map((t) => (
            <li
              key={t.key}
              className={`flex items-start gap-2.5 rounded-[10px] border px-3 py-2 text-sm ${
                t.status === "RUNNING"
                  ? "border-royal/40 bg-royal-soft/40"
                  : t.status === "FAILED"
                    ? "border-[#f5c2c2] bg-[#fdecec]/50"
                    : "border-line bg-mist/40"
              }`}
            >
              <div className="mt-0.5">
                <TaskIcon status={t.status} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-navy-900">
                  <span className="mr-1.5 text-xs text-subtle">{t.stepOrder}.</span>
                  {t.label}
                </p>
                {t.error && (
                  <p className="mt-0.5 line-clamp-2 text-xs text-danger">{t.error}</p>
                )}
                {!t.error && t.status === "SUCCEEDED" && t.output && (
                  <p className="mt-0.5 truncate text-xs text-muted">
                    {summarizeOutput(t.key, t.output)}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ol>

        {campaign && campaign.logs.length > 0 && (
          <div className="mt-4">
            <button
              type="button"
              onClick={() => setShowLogs((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-royal hover:underline"
            >
              {showLogs ? <ChevronUp className="size-3.5" aria-hidden /> : <ChevronDown className="size-3.5" aria-hidden />}
              {showLogs ? "Hide execution logs" : `Show execution logs (${campaign.logs.length})`}
            </button>
            {showLogs && (
              <div className="mt-2 max-h-64 overflow-y-auto rounded-[10px] border border-line bg-[#0f172a] p-3 font-mono text-xs text-slate-200">
                {campaign.logs.map((l) => (
                  <div key={l.id} className="flex gap-2 py-0.5">
                    <span className="shrink-0 text-slate-400">
                      {new Date(l.createdAt).toISOString().slice(11, 19)}
                    </span>
                    <span
                      className={
                        l.level === "error"
                          ? "text-rose-400"
                          : l.level === "warn"
                            ? "text-amber-300"
                            : l.level === "success"
                              ? "text-emerald-400"
                              : "text-slate-200"
                      }
                    >
                      {l.message}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

function summarizeOutput(key: string, o: Record<string, unknown>): string {
  switch (key) {
    case "load_config":
      return `${o.routesCount ?? 0} routes · ${o.activeKeywords ?? 0} keywords · ${o.llmProvider ? `${o.llmProvider}` : "No LLM"}`;
    case "audit_pages":
      return o.reused
        ? `Reused recent audit (${o.pagesCrawled ?? 0} pages, ${o.issues ?? 0} issues)`
        : o.fallback
          ? `Inventory fallback (${o.pagesInventoried ?? 0} pages)`
          : `${o.pagesCrawled ?? 0} pages crawled · ${o.issues ?? 0} issues`;
    case "keyword_research":
      return `+${o.pillarSeedsAdded ?? 0} seeds · +${o.gscOpportunitiesCreated ?? 0} GSC · +${o.aiSuggestionsAdded ?? 0} AI`;
    case "intent_analysis":
      return `${o.totalActiveKeywords ?? 0} active · ${o.intentUpdated ?? 0} classified`;
    case "keyword_mapping":
      return `${o.newlyMapped ?? 0} mapped · ${o.totalCannibalisationWarnings ?? 0} cannibalisation check(s)`;
    case "content_gaps":
      return `${o.newPlansCreated ?? 0} new gap plan(s)`;
    case "generate_content":
      return `${o.drafted ?? 0} draft(s) generated`;
    case "onpage_seo":
      return `${o.proposalsCreated ?? 0} metadata proposal(s)`;
    case "internal_links":
      return `${o.newLinkSuggestions ?? 0} link suggestion(s)`;
    case "technical_seo":
      return o.indexedPerGoogle != null
        ? `${o.indexedPerGoogle}/${o.totalImportantUrls} indexed per Google`
        : "Host & sitemap checked";
    case "save_drafts":
      return `${o.passed ?? 0} passed · ${o.flagged ?? 0} flagged`;
    case "generate_report":
      return `Report saved (${o.nextActionsCount ?? 0} next actions)`;
    default:
      return "Done";
  }
}
