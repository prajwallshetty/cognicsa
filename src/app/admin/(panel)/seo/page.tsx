import Link from "next/link";
import { GraduationCap, Cpu, Factory, Settings2, ArrowRight, FileBarChart2 } from "lucide-react";
import { requirePage } from "@/lib/auth/session";
import { can, type Role } from "@/lib/auth/permissions";
import { getCampaignDashboardData } from "@/lib/seo/campaign-dashboard";
import { Badge, Panel, Stat, Table, td, th } from "@/components/admin/ui";
import { CampaignControl, type SerializedCampaign } from "./campaign-control";
import { ApprovalQueue, QuickDraftCapForm } from "./approval-queue";

const n = (v: number) => v.toLocaleString("en-IN");
const fmtDate = (d: Date | string | null | undefined) =>
  d ? new Date(d).toISOString().slice(0, 16).replace("T", " ") + " UTC" : "Not run yet";

const pillarIcons = {
  academy: GraduationCap,
  software_embedded: Cpu,
  industrial_ai: Factory,
} as const;

const advancedLinks = [
  { href: "/admin/settings/integrations#providers", title: "AI Providers & Models", desc: "Connect API keys, select models, configure fallback providers." },
  { href: "/admin/seo/ai-usage", title: "AI Usage & Budget Limits", desc: "Token consumption, cost tracking, rate limits, and provider state." },
  { href: "/admin/seo/keywords", title: "Keyword Research", desc: "Full keyword database, clustering, intent, metrics source, and seeds." },
  { href: "/admin/seo/content", title: "Content Drafts & CMS", desc: "Edit, review, schedule, archive, and publish AI or manual articles." },
  { href: "/admin/seo/trending", title: "AI Blog Automation", desc: "Trending topic discovery, RSS feeds, and source verification." },
  { href: "/admin/seo/audit", title: "Site Audit & Technical SEO", desc: "Full crawl results, canonicals, headings, schema, and broken links." },
  { href: "/admin/seo/optimizer", title: "Page Optimizer", desc: "Approve/revert live title, meta description, and JSON-LD overrides." },
  { href: "/admin/seo/links", title: "Internal Links", desc: "Review and approve contextual internal linking suggestions." },
  { href: "/admin/seo/visibility", title: "Visibility & Indexing", desc: "Google URL Inspection results, host consistency, and brand queries." },
  { href: "/admin/seo/performance", title: "Core Web Vitals", desc: "PageSpeed Insights lab and CrUX field performance metrics." },
  { href: "/admin/seo/search-console", title: "Search Console", desc: "Sync queries, pages, country/device breakdowns, and inspection." },
  { href: "/admin/seo/tracking", title: "Tag Manager & GA4", desc: "Manage GA4, GTM, and conversion event tracking configuration." },
  { href: "/admin/seo/automations", title: "Scheduler & Jobs", desc: "Recurring cadences, background queue, retries, and job history." },
  { href: "/admin/seo/growth", title: "Growth Engine", desc: "SEO experiments, competitor tracking, and declining page refreshes." },
  { href: "/admin/seo/reports", title: "Reports", desc: "Daily, weekly, monthly, and campaign reports (PDF/CSV export)." },
  { href: "/admin/seo/integration-audit", title: "Integration Audit", desc: "Live health checks and diagnostic status for all connected services." },
];

export default async function UnifiedSeoEnginePage({ searchParams }: PageProps<"/admin/seo">) {
  const user = await requirePage("seo.view");
  const canPublish = can(user.role as Role, "content.publish");
  const canAutomate = can(user.role as Role, "settings.automation");
  const data = await getCampaignDashboardData();
  const denied = (await searchParams).denied;
  const m = data.metrics;

  const llmLabel = m.activeProvider
    ? `${m.activeProvider}${m.activeModel ? ` (${m.activeModel})` : ""}`
    : "No LLM connected";

  const serializedCampaign: SerializedCampaign | null = data.latestCampaign
    ? {
        id: data.latestCampaign.id,
        name: data.latestCampaign.name,
        status: data.latestCampaign.status,
        currentStep: data.latestCampaign.currentStep,
        totalSteps: data.latestCampaign.totalSteps,
        startedAt: data.latestCampaign.startedAt.toISOString(),
        finishedAt: data.latestCampaign.finishedAt?.toISOString() ?? null,
        reusedFromId: data.latestCampaign.reusedFromId,
        reportId: data.latestCampaign.reportId,
        summary: (data.latestCampaign.summary as Record<string, unknown> | null) ?? null,
        providerSummary: (data.latestCampaign.providerSummary as { provider?: string | null; model?: string | null } | null) ?? null,
        tasks: data.latestCampaign.tasks.map((t) => ({
          id: t.id,
          stepOrder: t.stepOrder,
          key: t.key,
          label: t.label,
          status: t.status,
          attempts: t.attempts,
          startedAt: t.startedAt?.toISOString() ?? null,
          finishedAt: t.finishedAt?.toISOString() ?? null,
          error: t.error,
          output: (t.output as Record<string, unknown> | null) ?? null,
        })),
        logs: data.latestCampaign.logs.map((l) => ({
          id: l.id,
          taskKey: l.taskKey,
          level: l.level,
          message: l.message,
          createdAt: l.createdAt.toISOString(),
        })),
      }
    : null;

  return (
    <div className="space-y-6">
      {denied && (
        <p role="alert" className="rounded-[10px] border border-line-strong bg-[#fff4de] p-3 text-sm">
          Your role does not have access to that section.
        </p>
      )}

      {/* 1. Hero & One-Click Automation Controller */}
      <CampaignControl initialCampaign={serializedCampaign} llmLabel={llmLabel} />

      {/* 2. Three Business Pillars */}
      <section aria-label="Business pillars">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-semibold tracking-tight text-navy-900">
            Three Business Pillars
          </h2>
          <span className="text-xs text-muted">
            Editorial priority: Academy {data.pillars[0]?.allocationPct}% · Software &amp; Embedded {data.pillars[1]?.allocationPct}% · Industrial AI {data.pillars[2]?.allocationPct}%
          </span>
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          {data.pillars.map((p) => {
            const Icon = pillarIcons[p.key];
            const isTop = p.key === "academy";
            return (
              <div
                key={p.key}
                className={`rounded-[var(--radius-lg)] border p-5 ${
                  isTop ? "border-royal/40 bg-royal-soft/20" : "border-line bg-white"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className={`flex size-9 items-center justify-center rounded-[10px] ${isTop ? "bg-royal text-white" : "bg-cloud text-navy-900"}`}>
                      <Icon className="size-4" aria-hidden />
                    </div>
                    <div>
                      <h3 className="font-display text-base font-semibold text-navy-900">{p.name}</h3>
                      <p className="text-xs text-muted">{p.allocationPct}% priority allocation</p>
                    </div>
                  </div>
                  <Badge tone={isTop ? "info" : "muted"}>{p.priorityLabel}</Badge>
                </div>

                <p className="mt-3 text-xs leading-relaxed text-muted">{p.summary}</p>

                <p className="mt-3 text-xs">
                  <span className="text-subtle">Primary target: </span>
                  <Link href={p.primaryUrl} target="_blank" className="font-medium text-royal hover:underline">
                    {p.primaryTarget}
                  </Link>
                </p>

                <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-3 text-center">
                  <div>
                    <dt className="text-[0.65rem] font-medium tracking-wide text-subtle uppercase">Keywords</dt>
                    <dd className="mt-0.5 text-sm font-semibold text-navy-900">{n(p.keywordsCount)}</dd>
                  </div>
                  <div>
                    <dt className="text-[0.65rem] font-medium tracking-wide text-subtle uppercase">Drafts</dt>
                    <dd className="mt-0.5 text-sm font-semibold text-navy-900">{n(p.draftsPending)}</dd>
                  </div>
                  <div>
                    <dt className="text-[0.65rem] font-medium tracking-wide text-subtle uppercase">Published</dt>
                    <dd className="mt-0.5 text-sm font-semibold text-navy-900">{n(p.publishedCount)}</dd>
                  </div>
                </dl>

                <div className="mt-3 flex items-center justify-between border-t border-line pt-2.5 text-xs text-muted">
                  {p.clicks != null ? (
                    <>
                      <span>{n(p.clicks)} clicks</span>
                      <span>{n(p.impressions ?? 0)} impr.</span>
                      <span>{p.avgPosition ? `Pos. ${p.avgPosition.toFixed(1)}` : "—"}</span>
                    </>
                  ) : (
                    <span>Search Console not connected</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. Key Real Metrics */}
      <section aria-label="SEO metrics" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Stat label="Automation status" value={m.automationStatus} sub={m.activeCampaignName ?? "Ready to run"} />
        <Stat
          label="Last campaign"
          value={m.lastCampaignDate ? new Date(m.lastCampaignDate).toISOString().slice(0, 10) : "—"}
          sub={m.lastSuccessfulRun ? `Last OK: ${new Date(m.lastSuccessfulRun).toISOString().slice(0, 10)}` : "No completed run yet"}
        />
        <Stat
          label="Indexed pages"
          value={m.indexedPages != null ? `${m.indexedPages} / ${m.totalImportantUrls}` : undefined}
          unavailable={m.indexedPages == null ? "Not inspected yet" : undefined}
          sub="Per Google URL Inspection"
        />
        <Stat
          label="Organic clicks (28d)"
          value={m.organicClicks != null ? n(m.organicClicks) : undefined}
          unavailable={m.organicClicks == null ? "GSC not connected" : undefined}
          sub={m.organicImpressions != null ? `${n(m.organicImpressions)} impressions` : undefined}
        />
        <Stat
          label="Average position"
          value={m.avgPosition != null ? m.avgPosition.toFixed(1) : undefined}
          unavailable={m.avgPosition == null ? "GSC not connected" : undefined}
          sub={m.ga4Connected ? `${n(m.keyEvents ?? 0)} GA4 key events` : "GA4 not connected"}
        />
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label="Content awaiting approval"
          value={n(m.awaitingApproval)}
          sub={`${m.pendingArticlesCount} drafts · ${m.pendingProposalsCount} fixes · ${m.pendingLinksCount} links`}
        />
        <Stat
          label="Automation errors"
          value={n(m.automationErrors)}
          sub="Failed jobs (7d) + failed campaign steps"
        />
        <Stat
          label="LLM provider in use"
          value={m.activeProvider ?? undefined}
          unavailable={!m.activeProvider ? "Not connected" : undefined}
          sub={m.activeModel ?? `${m.connectedProvidersCount} provider(s) connected`}
        />
        <Stat
          label="AI usage this month"
          value={n(m.monthlyTokens)}
          sub={
            m.monthlyLimitUsd
              ? `$${m.monthlyCostUsd.toFixed(2)} of $${m.monthlyLimitUsd} limit`
              : `${m.monthlyCostUsd.toFixed(2)} USD (priced models)`
          }
        />
      </section>

      {/* 4. Human Approval Queue */}
      <Panel
        title="Review & Approval Queue"
        description="Nothing is published automatically. Review drafts, check quality scores, approve individually or in a batch, and publish straight to the existing CMS."
        action={
          <Link href="/admin/seo/content" className="text-sm font-medium text-royal hover:underline">
            Open full CMS articles →
          </Link>
        }
      >
        <ApprovalQueue
          articles={data.pendingArticles}
          proposals={data.pendingProposals}
          canPublish={canPublish}
        />
      </Panel>

      {/* 5. Recent Campaigns */}
      <Panel
        title="Campaign History"
        description="Persistent record of every one-click automation run."
        action={
          <Link href="/admin/seo/reports" className="text-sm font-medium text-royal hover:underline">
            All reports →
          </Link>
        }
      >
        {data.recentCampaigns.length ? (
          <Table>
            <thead>
              <tr>
                <th className={th}>Campaign</th>
                <th className={th}>Status</th>
                <th className={th}>Progress</th>
                <th className={th}>Started</th>
                <th className={th}>Report</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.recentCampaigns.map((c) => (
                <tr key={c.id}>
                  <td className={`${td} font-medium text-navy-900`}>{c.name}</td>
                  <td className={td}>
                    <Badge tone={c.status === "COMPLETED" ? "ok" : c.status === "FAILED" || c.status === "CANCELLED" ? "bad" : c.status === "PAUSED" ? "warn" : "info"}>
                      {c.status}
                    </Badge>
                  </td>
                  <td className={td}>{c.currentStep}/{c.totalSteps}</td>
                  <td className={td}>{fmtDate(c.startedAt)}</td>
                  <td className={td}>
                    {c.reportId ? (
                      <Link href={`/admin/seo/reports/${c.reportId}`} className="inline-flex items-center gap-1 text-royal hover:underline">
                        <FileBarChart2 className="size-3.5" aria-hidden />
                        View
                      </Link>
                    ) : (
                      <span className="text-subtle">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <p className="text-sm text-muted">No campaigns have been run yet. Click <strong>START SEO AUTOMATION</strong> above to launch the first run.</p>
        )}
      </Panel>

      {/* 6. Collapsible Advanced Settings (preserves every existing feature) */}
      <details className="group rounded-[var(--radius-lg)] border border-line bg-white">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-6 py-4 select-none">
          <div className="flex items-center gap-2.5">
            <Settings2 className="size-5 text-royal" aria-hidden />
            <div>
              <h2 className="font-display text-base font-semibold text-navy-900">Advanced Settings</h2>
              <p className="text-xs text-muted">
                All existing SEO controls, LLM providers, keyword research, technical audits, scheduler, and budget limits.
              </p>
            </div>
          </div>
          <span className="text-xs font-medium text-royal group-open:hidden">Expand</span>
          <span className="hidden text-xs font-medium text-royal group-open:inline">Collapse</span>
        </summary>

        <div className="border-t border-line p-6 space-y-6">
          {canAutomate && (
            <div className="rounded-[var(--radius-md)] border border-line bg-mist/50 p-4">
              <h3 className="mb-2 text-sm font-semibold text-navy-900">Quick Automation Limit</h3>
              <QuickDraftCapForm initialCap={m.weeklyDrafts} />
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {advancedLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="flex flex-col justify-between rounded-[var(--radius-md)] border border-line bg-white p-3.5 transition hover:border-royal/40 hover:bg-royal-soft/15"
              >
                <div>
                  <h3 className="text-sm font-semibold text-navy-900">{item.title}</h3>
                  <p className="mt-1 text-xs text-muted">{item.desc}</p>
                </div>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-royal">
                  Open <ArrowRight className="size-3" aria-hidden />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </details>
    </div>
  );
}
