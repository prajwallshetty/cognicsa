import Link from "next/link";
import { GraduationCap, Cpu, Factory, Settings2, ArrowRight, FileBarChart2, ExternalLink, ShieldAlert } from "lucide-react";
import { requirePage } from "@/lib/auth/session";
import { can, type Role } from "@/lib/auth/permissions";
import { getCampaignDashboardData } from "@/lib/seo/campaign-dashboard";
import { Badge, Panel, Stat, Table, td, th } from "@/components/admin/ui";
import { CampaignControl, type SerializedCampaign } from "./campaign-control";
import { AutopilotSettingsForm, RollbackButton } from "./autopilot-panels";

const n = (v: number) => v.toLocaleString("en-IN");

const pillarIcons = {
  academy: GraduationCap,
  software_embedded: Cpu,
  industrial_ai: Factory,
} as const;

const pillarLabel = (p: string) =>
  p === "academy" ? "Academy" : p === "software_embedded" ? "Software & Embedded" : "Industrial AI";

const advancedLinks = [
  { href: "/admin/settings/integrations#providers", title: "AI Providers & Models", desc: "API keys, primary model selection, and fallback providers." },
  { href: "/admin/seo/ai-usage", title: "AI Usage & Budget Limits", desc: "Token consumption, cost tracking, rate limits, and provider state." },
  { href: "/admin/seo/keywords", title: "Keyword Research", desc: "Full keyword database, clustering, intent, and metrics provenance." },
  { href: "/admin/seo/content", title: "Content Archive & CMS", desc: "View/edit published blogs, revisions, and quality reports." },
  { href: "/admin/seo/audit", title: "Site Audit & Technical SEO", desc: "Crawl findings, canonicals, headings, schema, and broken links." },
  { href: "/admin/seo/optimizer", title: "Page Optimizer & Overrides", desc: "Inspect live SEO overrides and revision history." },
  { href: "/admin/seo/links", title: "Internal Links", desc: "Contextual internal linking rules and suggestions." },
  { href: "/admin/seo/programmes", title: "AR / VR / XR Programme", desc: "Keywords, traffic, enquiries and supporting articles for the AR / VR / XR & Spatial Computing page." },
  { href: "/admin/seo/visibility", title: "Visibility & Indexing", desc: "Google URL Inspection status, host check, and brand queries." },
  { href: "/admin/seo/performance", title: "Core Web Vitals", desc: "PageSpeed Insights lab and CrUX field metrics." },
  { href: "/admin/seo/search-console", title: "Search Console", desc: "Synced queries, landing pages, and breakdowns." },
  { href: "/admin/seo/tracking", title: "Tag Manager & GA4", desc: "GA4, GTM, and conversion event configuration." },
  { href: "/admin/seo/automations", title: "Scheduler & Jobs", desc: "Persistent background queue, retries, and job logs." },
  { href: "/admin/seo/growth", title: "Growth Engine", desc: "Experiments, competitor scans, and declining page analysis." },
  { href: "/admin/seo/reports", title: "Reports", desc: "Daily, weekly, monthly, and campaign PDF/CSV reports." },
  { href: "/admin/seo/integration-audit", title: "Integration Audit", desc: "Live health diagnostics for connected APIs." },
  { href: "/admin/analytics", title: "Analytics", desc: "Organic sessions, channels, devices, and conversions." },
];

export default async function AutonomousSeoEnginePage({ searchParams }: PageProps<"/admin/seo">) {
  const user = await requirePage("seo.view");
  const canManageAutomation = can(user.role as Role, "settings.automation");
  const canRollback = can(user.role as Role, "seo.optimizer");
  const data = await getCampaignDashboardData();
  const denied = (await searchParams).denied;
  const m = data.metrics;
  const ap = data.autopilot;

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

      {/* 1. Internal quick navigation bar */}
      <nav aria-label="SEO Automation sections" className="flex flex-wrap items-center gap-2 text-xs font-medium">
        {[
          ["#control", "Automation Control"],
          ["#activity", "Campaign Activity"],
          ["#published", "Published Content"],
          ["#performance", "SEO Performance"],
          ["#history", "Execution History"],
          ["#advanced", "Advanced Settings"],
        ].map(([href, label]) => (
          <a
            key={href}
            href={href}
            className="rounded-full border border-line bg-white px-3 py-1.5 text-navy-900 transition hover:border-royal/40 hover:text-royal"
          >
            {label}
          </a>
        ))}
      </nav>

      {/* 2. Automation Control & Live Campaign Activity */}
      <CampaignControl
        initialCampaign={serializedCampaign}
        autopilot={{
          enabled: ap.enabled,
          autoPublish: ap.autoPublish,
          paused: ap.paused,
          emergencyStopped: ap.emergencyStopped,
          qualityThreshold: ap.qualityThreshold,
          nextScheduledRunIst: data.nextScheduledRunIst,
          lastSuccessfulRunIst: data.lastSuccessfulRunIst,
        }}
        llmLabel={llmLabel}
        canManageAutomation={canManageAutomation}
      />

      {/* 3. SEO Performance Metrics */}
      <section id="performance" className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Stat label="Blogs published" value={n(m.blogsPublished)} sub="Live on /blog" />
          <Stat label="Pages created" value={n(m.pagesCreated)} sub="Published CMS pages" />
          <Stat label="Pages improved" value={n(m.pagesImproved)} sub="Auto-optimised with rollback" />
          <Stat label="Keywords researched" value={n(m.keywordsResearched)} sub="Active tracked terms" />
          <Stat label="Failed jobs (7d)" value={n(m.automationErrors)} sub={m.runningTask ?? "Queue healthy"} />
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Stat
            label="GSC clicks (28d)"
            value={m.organicClicks != null ? n(m.organicClicks) : undefined}
            unavailable={m.organicClicks == null ? "Not connected" : undefined}
          />
          <Stat
            label="GSC impressions (28d)"
            value={m.organicImpressions != null ? n(m.organicImpressions) : undefined}
            unavailable={m.organicImpressions == null ? "Not connected" : undefined}
          />
          <Stat
            label="Average position"
            value={m.avgPosition != null ? m.avgPosition.toFixed(1) : undefined}
            unavailable={m.avgPosition == null ? "Not connected" : undefined}
          />
          <Stat label="Organic enquiries (28d)" value={n(m.organicEnquiries)} sub="Attributed organic leads" />
          <Stat
            label="LLM usage (month)"
            value={n(m.monthlyTokens)}
            sub={m.monthlyLimitUsd ? `$${m.monthlyCostUsd.toFixed(2)} / $${m.monthlyLimitUsd}` : `$${m.monthlyCostUsd.toFixed(2)} priced`}
          />
        </div>

        {/* Three Business Pillars */}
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
                      <p className="text-xs text-muted">{p.allocationPct}% initial priority</p>
                    </div>
                  </div>
                  <Badge tone={isTop ? "info" : "muted"}>{p.priorityLabel}</Badge>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-muted">{p.summary}</p>
                <p className="mt-2.5 text-xs">
                  <span className="text-subtle">Primary target: </span>
                  <Link href={p.primaryUrl} target="_blank" className="font-medium text-royal hover:underline">
                    {p.primaryTarget}
                  </Link>
                </p>
                <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-line pt-3 text-center text-xs">
                  <div><dt className="text-subtle">Keywords</dt><dd className="font-semibold text-navy-900">{n(p.keywordsCount)}</dd></div>
                  <div><dt className="text-subtle">Published</dt><dd className="font-semibold text-navy-900">{n(p.publishedCount)}</dd></div>
                  <div><dt className="text-subtle">GSC Clicks</dt><dd className="font-semibold text-navy-900">{p.clicks != null ? n(p.clicks) : "—"}</dd></div>
                </dl>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. Automatically Published Content & Page Improvements (NO approval buttons) */}
      <div id="published">
      <Panel
        title="Published Content & Page Improvements"
        description="Content that passed the automated quality and safety gate is published directly to the CMS and added to the sitemap. Modified pages retain their previous version for one-click rollback."
      >
        <div className="space-y-5">
          <div>
            <h3 className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">
              Published Blogs ({data.publishedArticles.length})
            </h3>
            {data.publishedArticles.length ? (
              <div className="divide-y divide-line rounded-[var(--radius-md)] border border-line">
                {data.publishedArticles.map((a) => (
                  <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate font-semibold text-navy-900">{a.title}</span>
                        <Badge tone="ok">Published</Badge>
                        <Badge tone={a.pillar === "academy" ? "info" : "muted"}>{pillarLabel(a.pillar)}</Badge>
                        {a.qualityScore != null && <Badge tone="muted">Q {a.qualityScore}/100</Badge>}
                      </div>
                      <p className="mt-0.5 text-xs text-muted">
                        {a.targetKeyword ?? "—"} · {a.publishedAtIst}
                      </p>
                    </div>
                    <Link
                      href={`/blog/${a.slug}`}
                      target="_blank"
                      className="inline-flex items-center gap-1 text-xs font-medium text-royal hover:underline"
                    >
                      View live <ExternalLink className="size-3" aria-hidden />
                    </Link>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted">No published blogs yet. Enable automation or click <strong>Run Now</strong>.</p>
            )}
          </div>

          <div>
            <h3 className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">
              Automatically Improved SEO Pages ({data.improvedPages.length})
            </h3>
            {data.improvedPages.length ? (
              <div className="divide-y divide-line rounded-[var(--radius-md)] border border-line">
                {data.improvedPages.map((p) => (
                  <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 p-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-mono text-xs text-royal">{p.targetUrl} · {p.field}</p>
                      <p className="mt-0.5 truncate font-medium text-navy-900">{p.proposed}</p>
                      <p className="text-xs text-muted">{pillarLabel(p.pillar)} · {p.provider ?? "LLM"} · {p.createdAtIst}</p>
                    </div>
                    {canRollback && <RollbackButton path={p.targetUrl} />}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted">No pages have been auto-improved yet.</p>
            )}
          </div>

          {data.blockedDrafts.length > 0 && (
            <div className="rounded-[var(--radius-md)] border border-[#f5c2c2] bg-[#fdecec]/50 p-4">
              <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold tracking-wide text-danger uppercase">
                <ShieldAlert className="size-3.5" aria-hidden />
                Blocked by Quality Gate ({data.blockedDrafts.length})
              </h3>
              <ul className="space-y-1.5 text-xs text-navy-900">
                {data.blockedDrafts.map((b) => (
                  <li key={b.id}>
                    <strong>{b.targetKeyword ?? b.targetUrl}</strong> (Q {b.qualityScore ?? 0}/100): {b.reasons.join(" ")}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </Panel>
      </div>

      {/* 5. Execution History */}
      <div id="history">
      <Panel title="Execution History" description="Morning (09:00 AM IST) and Night (09:00 PM IST) autonomous runs.">
        {data.recentCampaigns.length ? (
          <Table>
            <thead>
              <tr>
                <th className={th}>Run</th>
                <th className={th}>Status</th>
                <th className={th}>Stages</th>
                <th className={th}>Started (IST)</th>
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
                  <td className={td}>{c.startedAtIst}</td>
                  <td className={td}>
                    {c.reportId ? (
                      <Link href={`/admin/seo/reports/${c.reportId}`} className="inline-flex items-center gap-1 text-royal hover:underline">
                        <FileBarChart2 className="size-3.5" aria-hidden />
                        View
                      </Link>
                    ) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <p className="text-sm text-muted">No execution history yet.</p>
        )}
      </Panel>
      </div>

      {/* 6. Collapsible Advanced Settings */}
      <details id="advanced" className="group rounded-[var(--radius-lg)] border border-line bg-white">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-6 py-4 select-none">
          <div className="flex items-center gap-2.5">
            <Settings2 className="size-5 text-royal" aria-hidden />
            <div>
              <h2 className="font-display text-base font-semibold text-navy-900">Advanced Settings</h2>
              <p className="text-xs text-muted">
                Quality thresholds, LLM providers, fallback models, Search Console, GA4, sitemap, scheduler, token budgets, and rollback tools.
              </p>
            </div>
          </div>
          <span className="text-xs font-medium text-royal group-open:hidden">Expand</span>
          <span className="hidden text-xs font-medium text-royal group-open:inline">Collapse</span>
        </summary>

        <div className="space-y-6 border-t border-line p-6">
          {canManageAutomation && (
            <div className="rounded-[var(--radius-md)] border border-line bg-mist/50 p-4">
              <h3 className="mb-3 text-sm font-semibold text-navy-900">Autonomous Publishing Controls</h3>
              <AutopilotSettingsForm
                qualityThreshold={ap.qualityThreshold}
                maxBlogsPerRun={ap.maxBlogsPerRun}
                maxPagesPerRun={ap.maxPagesPerRun}
              />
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
