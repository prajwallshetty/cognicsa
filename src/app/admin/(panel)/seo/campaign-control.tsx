"use client";

import { useActionState, useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Play,
  Pause,
  OctagonAlert,
  ShieldOff,
  ShieldCheck,
  Power,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Clock,
  SkipForward,
  FileBarChart2,
  ChevronDown,
  ChevronUp,
  CalendarClock,
} from "lucide-react";
import {
  startAutomationAction,
  pauseAutomationAction,
  resumeAutomationAction,
  toggleAutomationAction,
  toggleAutoPublishAction,
  emergencyStopAction,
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

export interface AutopilotStateProp {
  enabled: boolean;
  autoPublish: boolean;
  paused: boolean;
  emergencyStopped: boolean;
  qualityThreshold: number;
  nextScheduledRunIst: string;
  lastSuccessfulRunIst: string;
}

const statusTone = (status: string): "ok" | "warn" | "bad" | "info" | "muted" => {
  switch (status) {
    case "COMPLETED":
    case "SUCCEEDED":
    case "ON":
      return "ok";
    case "RUNNING":
    case "QUEUED":
      return "info";
    case "PAUSED":
    case "SKIPPED":
      return "warn";
    case "FAILED":
    case "CANCELLED":
    case "EMERGENCY STOPPED":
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
  autopilot,
  llmLabel,
  canManageAutomation,
}: {
  initialCampaign: SerializedCampaign | null;
  autopilot: AutopilotStateProp;
  llmLabel: string;
  canManageAutomation: boolean;
}) {
  const router = useRouter();
  const [campaign, setCampaign] = useState<SerializedCampaign | null>(initialCampaign);
  const [showLogs, setShowLogs] = useState(false);

  const [toggleState, toggleAct, isToggling] = useActionState(toggleAutomationAction, null);
  const [pubState, pubAct, isTogglingPub] = useActionState(toggleAutoPublishAction, null);
  const [startState, startAct, isStarting] = useActionState(startAutomationAction, null);
  const [pauseState, pauseAct, isPausing] = useActionState(pauseAutomationAction, null);
  const [resumeState, resumeAct, isResuming] = useActionState(resumeAutomationAction, null);
  const [stopState, stopAct, isStopping] = useActionState(emergencyStopAction, null);

  const fetchLatest = useCallback(
    async (id?: string) => {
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
        // Ignore transient network hiccup
      }
    },
    [router],
  );

  useEffect(() => {
    const cid = (startState?.data as { campaignId?: string } | undefined)?.campaignId;
    if (!cid) return;
    const t = setTimeout(() => {
      void fetchLatest(cid);
    }, 0);
    return () => clearTimeout(t);
  }, [startState, fetchLatest]);

  const isActive = campaign?.status === "RUNNING" || campaign?.status === "QUEUED";

  useEffect(() => {
    if (!isActive || !campaign?.id) return;
    const timer = setInterval(() => {
      void fetchLatest(campaign.id);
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

  const masterLabel = autopilot.emergencyStopped
    ? "EMERGENCY STOPPED"
    : autopilot.paused
      ? "PAUSED"
      : autopilot.enabled
        ? "ON"
        : "OFF";

  const feedback =
    stopState?.error || toggleState?.error || pubState?.error || startState?.error || pauseState?.error || resumeState?.error ||
    stopState?.ok || toggleState?.ok || pubState?.ok || startState?.ok || pauseState?.ok || resumeState?.ok;
  const isError = Boolean(
    stopState?.error || toggleState?.error || pubState?.error || startState?.error || pauseState?.error || resumeState?.error,
  );

  return (
    <section id="control" className="rounded-[var(--radius-lg)] border border-line bg-white p-6 shadow-xs">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl font-bold tracking-tight text-navy-900 sm:text-3xl">
              COGNICSA SEO ENGINE
            </h1>
            <Badge tone={statusTone(masterLabel)}>
              SEO AUTOMATION: {masterLabel}
            </Badge>
            <Badge tone={autopilot.autoPublish && !autopilot.emergencyStopped ? "ok" : "warn"}>
              {autopilot.autoPublish && !autopilot.emergencyStopped ? "AUTO-PUBLISH ON" : "AUTO-PUBLISH OFF"}
            </Badge>
          </div>
          <p className="mt-1.5 max-w-2xl text-sm text-muted">
            Autonomous SEO engine: researches, improves existing pages, creates supporting pages &amp; blogs, validates quality, and publishes automatically.
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-muted">
            <span className="inline-flex items-center gap-1.5 font-medium text-navy-900">
              <CalendarClock className="size-3.5 text-royal" aria-hidden />
              09:00 AM IST &amp; 09:00 PM IST (Asia/Kolkata)
            </span>
            <span>Next run: <strong className="text-navy-900">{autopilot.nextScheduledRunIst}</strong></span>
            <span>Last OK: <strong className="text-navy-900">{autopilot.lastSuccessfulRunIst}</strong></span>
            <span>LLM: <strong className="text-navy-900">{llmLabel}</strong></span>
          </div>
        </div>

        {/* Primary Autonomous Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {canManageAutomation && (
            <form action={toggleAct}>
              <input type="hidden" name="enable" value={autopilot.enabled && !autopilot.emergencyStopped ? "0" : "1"} />
              <button
                type="submit"
                disabled={isToggling}
                className={`inline-flex h-11 items-center gap-2 rounded-[10px] px-5 text-sm font-semibold shadow-sm transition disabled:opacity-60 ${
                  autopilot.enabled && !autopilot.emergencyStopped
                    ? "border border-line-strong bg-white text-navy-900 hover:bg-mist"
                    : "bg-royal text-white hover:bg-royal/90"
                }`}
              >
                <Power className="size-4" aria-hidden />
                {autopilot.enabled && !autopilot.emergencyStopped ? "Disable Automation" : "Enable Automation"}
              </button>
            </form>
          )}

          <form action={startAct}>
            <input type="hidden" name="forceNew" value="0" />
            <button
              type="submit"
              disabled={isStarting || isActive}
              className="inline-flex h-11 items-center gap-2 rounded-[10px] bg-navy-900 px-4 text-sm font-semibold text-white hover:bg-navy-900/90 disabled:opacity-50"
            >
              {isStarting || isActive ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Play className="size-4 fill-current" aria-hidden />}
              {isActive ? "Running..." : "Run Now"}
            </button>
          </form>

          {autopilot.paused || autopilot.emergencyStopped ? (
            <form action={resumeAct}>
              <button
                type="submit"
                disabled={isResuming}
                className="inline-flex h-11 items-center gap-2 rounded-[10px] border border-[#b8e2cb] bg-[#e7f6ee] px-4 text-sm font-medium text-[#0c5d37] hover:bg-[#d7f0e2] disabled:opacity-60"
              >
                <Play className="size-4" aria-hidden />
                Resume
              </button>
            </form>
          ) : (
            <form action={pauseAct}>
              <input type="hidden" name="campaignId" value={campaign?.id ?? ""} />
              <button
                type="submit"
                disabled={isPausing}
                className="inline-flex h-11 items-center gap-2 rounded-[10px] border border-line-strong bg-white px-4 text-sm font-medium text-navy-900 hover:bg-mist disabled:opacity-60"
              >
                <Pause className="size-4" aria-hidden />
                Pause
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Safety Bar */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-line bg-mist/60 px-4 py-2.5">
        <span className="text-xs text-muted">
          Quality gate: <strong className="text-navy-900">Score ≥ {autopilot.qualityThreshold}/100</strong> · Duplicate check, claim guard &amp; automatic rollback enabled · No manual approval queue.
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {canManageAutomation && (
            <form action={pubAct}>
              <input type="hidden" name="autoPublish" value={autopilot.autoPublish ? "0" : "1"} />
              <button
                type="submit"
                disabled={isTogglingPub}
                className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-line-strong bg-white px-3 text-xs font-medium text-navy-900 hover:bg-mist disabled:opacity-60"
              >
                {autopilot.autoPublish ? <ShieldOff className="size-3.5 text-[#9a6200]" aria-hidden /> : <ShieldCheck className="size-3.5 text-success" aria-hidden />}
                {autopilot.autoPublish ? "Stop Automatic Publishing" : "Enable Automatic Publishing"}
              </button>
            </form>
          )}
          <form action={stopAct}>
            <button
              type="submit"
              disabled={isStopping}
              className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-[#f5c2c2] bg-[#fdecec] px-3 text-xs font-semibold text-danger hover:bg-[#fbdada] disabled:opacity-60"
            >
              <OctagonAlert className="size-3.5" aria-hidden />
              Emergency Stop
            </button>
          </form>
        </div>
      </div>

      {feedback && (
        <p
          role={isError ? "alert" : "status"}
          className={`mt-4 rounded-[10px] border px-3.5 py-2.5 text-sm ${
            isError
              ? "border-[#f5c2c2] bg-[#fdecec] text-danger"
              : "border-[#b8e2cb] bg-[#e7f6ee] text-[#0c5d37]"
          }`}
        >
          {feedback}
        </p>
      )}

      {/* Campaign Activity (12-stage execution) */}
      <div id="activity" className="mt-6 border-t border-line pt-5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
          <span className="font-medium text-navy-900">
            {campaign
              ? `${campaign.name} — ${doneCount} of ${tasks.length} stages processed`
              : "12-stage autonomous workflow ready"}
          </span>
          <div className="flex items-center gap-3">
            {campaign?.reportId && !isActive && (
              <Link href={`/admin/seo/reports/${campaign.reportId}`} className="inline-flex items-center gap-1 font-medium text-royal hover:underline">
                <FileBarChart2 className="size-3.5" aria-hidden />
                Report
              </Link>
            )}
            <span>{campaign ? `${pct}%` : "Idle"}</span>
          </div>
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
              <div className="mt-0.5"><TaskIcon status={t.status} /></div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-navy-900">
                  <span className="mr-1.5 text-xs text-subtle">{t.stepOrder}.</span>
                  {t.label}
                </p>
                {t.error && <p className="mt-0.5 line-clamp-2 text-xs text-danger">{t.error}</p>}
                {!t.error && t.status === "SUCCEEDED" && t.output && (
                  <p className="mt-0.5 truncate text-xs text-muted">{summarizeOutput(t.key, t.output)}</p>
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
                    <span className="shrink-0 text-slate-400">{new Date(l.createdAt).toISOString().slice(11, 19)}</span>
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
      return `${o.routesCount ?? 0} routes · ${o.activeKeywords ?? 0} keywords · ${o.llmProvider ?? "No LLM"}`;
    case "audit_pages":
      return o.reused
        ? `Reused audit (${o.pagesCrawled ?? 0} pages, ${o.issues ?? 0} issues)`
        : o.fallback
          ? `Inventory fallback (${o.pagesInventoried ?? 0} pages)`
          : `${o.pagesCrawled ?? 0} pages · ${o.issues ?? 0} issues`;
    case "keyword_research":
      return `+${o.pillarSeedsAdded ?? 0} seeds · +${o.gscOpportunitiesCreated ?? 0} GSC · +${o.aiSuggestionsAdded ?? 0} AI`;
    case "intent_analysis":
      return `${o.totalActiveKeywords ?? 0} active · ${o.intentUpdated ?? 0} classified`;
    case "keyword_mapping":
      return `${o.newlyMapped ?? 0} mapped · ${o.totalCannibalisationWarnings ?? 0} cannibalisation warning(s)`;
    case "content_gaps":
      return `${o.newPlansCreated ?? 0} new gap plan(s)`;
    case "generate_content":
      return `${o.published ?? 0} auto-published · ${o.drafted ?? 0} generated`;
    case "onpage_seo":
      return `${o.pagesImproved ?? 0} page(s) improved`;
    case "internal_links":
      return `${o.newLinkSuggestions ?? 0} link suggestion(s)`;
    case "technical_seo":
      return o.indexedPerGoogle != null
        ? `${o.indexedPerGoogle}/${o.totalImportantUrls} indexed per Google`
        : "Host & sitemap checked";
    case "save_drafts":
      return `${o.passed ?? 0} passed · ${o.blocked ?? 0} blocked`;
    case "generate_report":
      return `Report saved (${o.nextActionsCount ?? 0} next actions)`;
    default:
      return "Done";
  }
}
