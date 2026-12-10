import Link from "next/link";
import { requirePage } from "@/lib/auth/session";
import { db } from "@/lib/prisma";
import { getSecret } from "@/lib/credentials";
import { can, type Role } from "@/lib/auth/permissions";
import { automationConfig } from "@/lib/services/system/automation-config";
import { discoveryState, getBlogSettings, type BlogReport } from "@/lib/blog-engine/engine";
import { blogCategories, categoryById, feeds, modeLabels, blogModes, scoreKeys, scoreLabels, type ScorePart, type Signal } from "@/lib/blog-engine/rules";
import { ActionForm, Submit } from "@/components/admin/forms";
import { Badge, PageTitle, Panel, Stat, Table, fieldCls, labelCls, td, th } from "@/components/admin/ui";
import { addTopicByHand, control, runStep, saveSettings, topicAction } from "./actions";

// Manual steps run right after the response (next/server `after`), inside this page's time limit.
export const maxDuration = 300;

const VIEWS = ["DISCOVERED", "APPROVED", "RESEARCHED", "DRAFTED", "DUPLICATE", "REJECTED", "ARCHIVED", "FAILED"] as const;
const daysAgo = (d: number) => new Date(Date.now() - d * 86_400_000);
const when = (d: Date | string | null | undefined) => (d ? new Date(d).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }) : "never");

function Act({ id, action, label, danger }: { id: string; action: string; label: string; danger?: boolean }) {
  return <ActionForm action={topicAction} refreshOnSuccess><input type="hidden" name="id" value={id} /><input type="hidden" name="action" value={action} /><Submit variant={danger ? "danger" : "secondary"}>{label}</Submit></ActionForm>;
}
function Run({ type, label, topicId, primary }: { type: string; label: string; topicId?: string; primary?: boolean }) {
  return <ActionForm action={runStep}><input type="hidden" name="type" value={type} />{topicId && <input type="hidden" name="topicId" value={topicId} />}<Submit variant={primary ? "primary" : "secondary"} pendingText="Starting…">{label}</Submit></ActionForm>;
}
function Control({ action, label, primary }: { action: string; label: string; primary?: boolean }) {
  return <ActionForm action={control} refreshOnSuccess><input type="hidden" name="action" value={action} /><Submit variant={primary ? "primary" : "secondary"}>{label}</Submit></ActionForm>;
}

export default async function TrendingBlogPage({ searchParams }: PageProps<"/admin/seo/trending">) {
  const user = await requirePage("content.edit");
  const role = user.role as Role;
  const sp = await searchParams;
  const view = (VIEWS as readonly string[]).includes(String(sp.view)) ? String(sp.view) : "DISCOVERED";
  const page = Math.max(1, Number(sp.page) || 1), take = 15;
  const since = daysAgo(7);

  const [settings, discovery, byStatus, topics, total, awaiting, scheduled, published, rejectedArticles, failedJobs, jobs, automations, usage, reports, connected] = await Promise.all([
    getBlogSettings(),
    discoveryState(),
    db().blogTopic.groupBy({ by: ["status"], _count: true }),
    db().blogTopic.findMany({ where: { status: view }, orderBy: [{ score: "desc" }, { discoveredAt: "desc" }], take, skip: (page - 1) * take }),
    db().blogTopic.count({ where: { status: view } }),
    db().article.findMany({ where: { source: "AI", status: { in: ["IN_REVIEW", "DRAFT"] } }, orderBy: { updatedAt: "desc" }, take: 10, select: { id: true, title: true, status: true, qualityReport: true } }),
    db().article.findMany({ where: { status: "APPROVED" }, orderBy: { scheduledFor: "asc" }, take: 10, select: { id: true, title: true, scheduledFor: true } }),
    db().article.count({ where: { source: "AI", status: "PUBLISHED" } }),
    db().article.count({ where: { source: "AI", status: "REJECTED" } }),
    db().job.count({ where: { type: { startsWith: "blog_" }, status: "DEAD", createdAt: { gte: since } } }),
    db().job.findMany({ where: { type: { startsWith: "blog_" } }, orderBy: { createdAt: "desc" }, take: 12 }),
    db().automation.findMany({ where: { key: { startsWith: "blog_" } } }),
    db().aiUsage.groupBy({ by: ["provider", "status"], where: { module: "blog", createdAt: { gte: since } }, _count: true, _sum: { credits: true, inputTokens: true, outputTokens: true } }),
    db().setting.findUnique({ where: { key: "blog_reports" } }),
    Promise.all((["groq", "gemini", "tavily"] as const).map(async (p) => ({ p, on: Boolean(await getSecret(p)) }))),
  ]);

  const n = (s: string) => byStatus.find((x) => x.status === s)?._count ?? 0;
  const allTopics = byStatus.reduce((a, x) => a + x._count, 0);
  const next = automations.find((a) => a.key === "blog_discovery");
  const scheduleOn = automations.some((a) => a.enabled);
  const report = ((reports?.value ?? []) as unknown as BlogReport[])[0];
  const draftsWaiting = awaiting.filter((a) => a.status === "IN_REVIEW").length;
  const href = (v: string, p = 1) => `/admin/seo/trending?view=${v}&page=${p}`;
  const pages = Math.max(1, Math.ceil(total / take));

  return (
    <>
      <PageTitle title="Trending Blog Automation" description="Finds current topics from real sources, researches and drafts them, and holds every article for approval. Nothing is published that a person has not approved.">
        <div className="flex flex-wrap gap-2">
          <Badge tone="info">{modeLabels[settings.mode]}</Badge>
          <Badge tone={settings.paused ? "warn" : scheduleOn ? "ok" : "muted"}>{settings.paused ? "paused" : scheduleOn ? "schedule on" : "schedule off"}</Badge>
          {connected.map((c) => <Badge key={c.p} tone={c.on ? "ok" : "bad"}>{c.p} {c.on ? "connected" : "not connected"}</Badge>)}
        </div>
      </PageTitle>

      <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-5">
        <Stat label="Topics discovered" value={allTopics} sub={`${n("DUPLICATE")} duplicates`} />
        <Stat label="Awaiting research" value={n("APPROVED")} sub="approved topics" />
        <Stat label="Researched" value={n("RESEARCHED")} sub="ready to draft" />
        <Stat label="Drafted" value={n("DRAFTED")} />
        <Stat label="Awaiting approval" value={draftsWaiting} />
        <Stat label="Approved" value={scheduled.length} sub={`${scheduled.filter((a) => a.scheduledFor).length} scheduled`} />
        <Stat label="Published" value={published} />
        <Stat label="Rejected" value={n("REJECTED") + rejectedArticles} />
        <Stat label="Failed jobs (7 days)" value={failedJobs} />
        <Stat label="Last discovery" value={<span className="text-base">{when(discovery?.at)}</span>} sub={next?.enabled ? `next ${when(next.nextRunAt)}` : "no run scheduled"} />
      </div>

      {can(role, "content.generate") && (
        <Panel className="mt-4" title="Run now" description="Each step runs in the background through the job queue; results appear in the job history below.">
          <div className="flex flex-wrap items-start gap-2">
            <Run type="blog_discovery" label="Discover topics" primary />
            <Run type="blog_scoring" label="Rescore" />
            <Run type="blog_research" label="Research next" />
            <Run type="blog_drafts" label="Draft next" />
            {can(role, "content.publish") && <Run type="blog_publish" label="Publish due" />}
            <Run type="blog_weekly_report" label="Build weekly report" />
          </div>
          {can(role, "settings.automation") && (
            <div className="mt-4 flex flex-wrap items-start gap-2 border-t border-line pt-4">
              {settings.paused ? <Control action="resume" label="Resume" primary /> : <Control action="pause" label="Pause" />}
              {scheduleOn ? <Control action="schedule-off" label="Switch daily schedule off" /> : <Control action="schedule-on" label="Switch daily schedule on" />}
              <p className="w-full text-xs text-muted">The schedule runs when something calls <code>/api/cron/tick</code> with the cron secret.{!automationConfig().enabled && " SEO_AUTOMATION_ENABLED=false currently blocks all scheduled runs."}</p>
            </div>
          )}
        </Panel>
      )}

      <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-2 [&>*]:min-w-0">
        <Panel title="Drafts to review" description="Open one to preview, edit, regenerate a section, approve, schedule, publish or reject it.">
          {awaiting.length ? <ul className="space-y-2 text-sm">{awaiting.map((a) => { const q = a.qualityReport as { score?: number; passed?: boolean } | null; return (
            <li key={a.id} className="flex items-start justify-between gap-3"><Link className="text-royal hover:underline" href={`/admin/seo/content/${a.id}`}>{a.title}</Link>
              <Badge tone={q?.passed ? "ok" : "warn"}>{a.status === "IN_REVIEW" ? "in review" : "needs work"} · {q?.score ?? "–"}</Badge></li>); })}</ul>
            : <p className="text-sm text-muted">No drafts waiting.</p>}
        </Panel>
        <Panel title="Approved and scheduled">
          {scheduled.length ? <ul className="space-y-2 text-sm">{scheduled.map((a) => <li key={a.id} className="flex items-start justify-between gap-3"><Link className="text-royal hover:underline" href={`/admin/seo/content/${a.id}`}>{a.title}</Link><span className="text-xs text-muted">{a.scheduledFor ? when(a.scheduledFor) : "no date"}</span></li>)}</ul>
            : <p className="text-sm text-muted">Nothing approved and waiting.</p>}
        </Panel>
      </div>

      <Panel className="mt-4" title="Topics">
        <nav className="mb-3 flex flex-wrap gap-2 text-sm" aria-label="Topic status">
          {VIEWS.map((v) => <Link key={v} href={href(v)} aria-current={v === view ? "page" : undefined} className={`rounded-full border px-3 py-1 ${v === view ? "border-navy-900 bg-navy-900 text-white" : "border-line-strong text-navy-900"}`}>{v.toLowerCase()} ({n(v)})</Link>)}
        </nav>
        {topics.length ? (
          <Table><thead><tr><th className={th}>Topic</th><th className={th}>Category</th><th className={th}>Score</th><th className={th}>Actions</th></tr></thead>
            <tbody className="divide-y divide-line">{topics.map((t) => {
              const signals = t.signals as unknown as Signal[];
              return (
                <tr key={t.id}>
                  <td className={td}>
                    <p className="font-medium text-navy-900">{t.title}</p>
                    <p className="mt-0.5 text-xs text-muted">{t.discoverySource} · discovered {t.discoveredAt.toISOString().slice(0, 10)}{t.audience ? ` · ${t.audience}` : ""}{t.intent ? ` · ${t.intent}` : ""}</p>
                    {t.primaryKeyword && <p className="text-xs text-muted">Keywords: {[t.primaryKeyword, ...t.secondaryKeywords].join(", ")}</p>}
                    {t.sensitiveReason && <p className="text-xs text-danger">Sensitive: {t.sensitiveReason}</p>}
                    {t.duplicateOf && <p className="text-xs text-muted">Duplicate of “{t.duplicateOf}”</p>}
                    {t.lastError && <p className="text-xs text-danger">{t.lastError}</p>}
                    {signals.length > 0 && <details className="mt-1 text-xs"><summary className="cursor-pointer text-royal">{signals.length} source(s)</summary><ul className="mt-1 space-y-1">{signals.map((s) => <li key={s.url}><a className="break-words text-royal hover:underline" href={s.url} target="_blank" rel="noreferrer">{s.title}</a> <span className="text-muted">— {s.name}, {s.publishedAt?.slice(0, 10) ?? "undated"}</span></li>)}</ul></details>}
                  </td>
                  <td className={td}>{categoryById(t.category)?.label ?? t.category}<div className="mt-1"><Badge tone={t.trend === "trending" ? "ok" : "muted"}>{t.trend}</Badge></div></td>
                  <td className={td}>
                    <details><summary className="cursor-pointer font-semibold">{t.score}</summary>
                      <ul className="mt-1 w-64 space-y-0.5 text-xs text-muted">{((t.scoreBreakdown as unknown as ScorePart[] | null) ?? []).map((p) => <li key={p.key}>{p.label}: <strong>{p.value ?? "not measured"}</strong> × {p.weight} <span className="block">{p.note}</span></li>)}</ul>
                    </details>
                  </td>
                  <td className={td}>
                    {can(role, "content.generate") && (
                      <div className="flex flex-wrap gap-2">
                        {t.status === "DISCOVERED" && <Act id={t.id} action="approve" label="Approve" />}
                        {["DISCOVERED", "APPROVED"].includes(t.status) && <Run type="blog_research" topicId={t.id} label="Research" />}
                        {t.status === "RESEARCHED" && <Run type="blog_drafts" topicId={t.id} label="Draft" />}
                        {["DISCOVERED", "APPROVED", "RESEARCHED"].includes(t.status) && <Act id={t.id} action="reject" label="Reject" danger />}
                        {["REJECTED", "ARCHIVED", "DUPLICATE", "FAILED"].includes(t.status) && <Act id={t.id} action="restore" label="Restore" />}
                        {t.articleId && <Link className="text-sm text-royal hover:underline" href={`/admin/seo/content/${t.articleId}`}>Open draft</Link>}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}</tbody></Table>
        ) : <p className="text-sm text-muted">No topics with this status.</p>}
        <div className="mt-3 flex items-center justify-between text-sm text-muted">
          <span>{total} topic{total === 1 ? "" : "s"} · page {page} of {pages}</span>
          <span className="flex gap-3">{page > 1 && <Link className="text-royal hover:underline" href={href(view, page - 1)}>Previous</Link>}{page < pages && <Link className="text-royal hover:underline" href={href(view, page + 1)}>Next</Link>}</span>
        </div>
        {can(role, "content.generate") && (
          <ActionForm action={addTopicByHand} resetOnSuccess refreshOnSuccess className="mt-4 border-t border-line pt-4">
            <div className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr_auto] sm:items-end">
              <div><label className={labelCls} htmlFor="nt">Add a topic</label><input id="nt" name="title" required className={fieldCls} /></div>
              <div><label className={labelCls} htmlFor="nc">Category</label><select id="nc" name="category" className={fieldCls}>{blogCategories.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select></div>
              <div><label className={labelCls} htmlFor="nk">Keyword (optional)</label><input id="nk" name="keyword" className={fieldCls} /></div>
              <Submit>Add</Submit>
            </div>
          </ActionForm>
        )}
      </Panel>

      <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-2 [&>*]:min-w-0">
        <Panel title="Job history">
          {jobs.length ? <ul className="space-y-2 text-xs">{jobs.map((j) => (
            <li key={j.id}><details><summary className="cursor-pointer"><Badge tone={j.status === "SUCCEEDED" ? "ok" : j.status === "DEAD" || j.status === "FAILED" ? "bad" : "warn"}>{j.status.toLowerCase()}</Badge> {j.type.replace("blog_", "").replace("_", " ")} · {when(j.createdAt)}</summary>
              <pre className="mt-1 max-h-48 overflow-auto rounded-[10px] bg-mist p-2 whitespace-pre-wrap">{j.log || "No log yet."}</pre></details>
              {j.lastError && <p className="text-danger">{j.lastError}</p>}</li>))}</ul>
            : <p className="text-sm text-muted">No blog jobs have run yet.</p>}
        </Panel>
        <div className="space-y-4">
          <Panel title="Provider usage (blog, 7 days)">
            {usage.length ? <Table><thead><tr><th className={th}>Provider</th><th className={th}>Outcome</th><th className={th}>Requests</th><th className={th}>Tokens</th><th className={th}>Credits</th></tr></thead>
              <tbody className="divide-y divide-line">{usage.map((u) => <tr key={`${u.provider}${u.status}`}><td className={td}>{u.provider}</td><td className={td}>{u.status.toLowerCase()}</td><td className={td}>{u._count}</td><td className={td}>{(u._sum.inputTokens ?? 0) + (u._sum.outputTokens ?? 0)}</td><td className={td}>{u._sum.credits ?? "—"}</td></tr>)}</tbody></Table>
              : <p className="text-sm text-muted">No provider requests yet.</p>}
          </Panel>
          <Panel title="Last discovery">
            {discovery ? (<div className="text-xs">
              <p>{discovery.feeds.filter((f) => f.ok).length}/{discovery.feeds.length} feeds answered · {discovery.searches.filter((s) => s.ok).length}/{discovery.searches.length} searches · {discovery.created} new, {discovery.duplicates} duplicate</p>
              <ul className="mt-1 text-danger">{[...discovery.feeds.filter((f) => !f.ok).map((f) => `${f.name}: ${f.error}`), ...discovery.searches.filter((s) => !s.ok).map((s) => `${s.query}: ${s.error}`), ...discovery.notes].map((x) => <li key={x}>{x}</li>)}</ul>
            </div>) : <p className="text-sm text-muted">Discovery has not run yet.</p>}
          </Panel>
          <Panel title="Weekly report" description={report ? `${report.from.slice(0, 10)} to ${report.to.slice(0, 10)}` : undefined}>
            {report ? (<div className="space-y-1 text-sm">
              <p>{report.discovered} discovered · {report.researched} researched · {report.drafted} drafted · {report.approved} approved · {report.published} published · {report.rejected} rejected · {report.duplicates} duplicates</p>
              <p className="text-muted">{report.providers.map((p) => `${p.provider}: ${p.requests} requests${p.errors ? `, ${p.errors} errors` : ""}${p.credits != null ? `, ${p.credits} credits` : ""}`).join(" · ")}</p>
              <p className="text-muted">Search Console, blog pages: {report.search ? `${report.search.clicks} clicks, ${report.search.impressions} impressions` : "no data"}. Enquiries sent from blog pages: {report.enquiries}.</p>
              <p className="text-muted">Pending: {report.pending.toResearch} to research, {report.pending.toDraft} to draft, {report.pending.awaitingApproval} awaiting approval, {report.pending.scheduled} scheduled.</p>
              {report.sourcesUsed.length > 0 && <p className="text-xs text-muted">Sources used: {report.sourcesUsed.join(", ")}</p>}
              {report.errors.length > 0 && <ul className="text-xs text-danger">{report.errors.map((e, i) => <li key={i}>{e}</li>)}</ul>}
            </div>) : <p className="text-sm text-muted">No report yet.</p>}
          </Panel>
        </div>
      </div>

      {can(role, "settings.automation") && (
        <Panel className="mt-4" title="Settings">
          <ActionForm action={saveSettings} refreshOnSuccess className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-4">
              <div><label className={labelCls} htmlFor="mode">Publishing mode</label><select id="mode" name="mode" defaultValue={settings.mode} className={fieldCls}>{blogModes.map((m) => <option key={m} value={m}>{modeLabels[m]}</option>)}</select></div>
              {([["minScore", "Minimum topic score", 0, 100], ["minQuality", "Minimum quality score", 50, 100], ["newTopicsPerRun", "New topics per discovery", 1, 20], ["searchesPerRun", "News searches per discovery", 0, 8], ["researchPerRun", "Topics researched per day", 0, 5], ["draftsPerRun", "Drafts per day", 0, 3], ["maxAgeDays", "Newest-item window (days)", 1, 60]] as const).map(([k, label, min, max]) => (
                <div key={k}><label className={labelCls} htmlFor={k}>{label}</label><input id={k} name={k} type="number" min={min} max={max} defaultValue={settings[k]} className={fieldCls} /></div>
              ))}
            </div>
            <fieldset><legend className={labelCls}>Auto-publish after approval (only in “Approved auto-publishing” mode; sensitive subjects are always manual)</legend>
              <div className="grid gap-1 text-sm sm:grid-cols-3">{blogCategories.map((c) => <label key={c.id} className="flex items-center gap-2"><input type="checkbox" name="autoPublish" value={c.id} defaultChecked={settings.autoPublish.includes(c.id)} />{c.label}</label>)}</div>
            </fieldset>
            <details><summary className="cursor-pointer text-sm font-medium">Sources ({feeds.length - settings.disabledFeeds.length} of {feeds.length} feeds on)</summary>
              <div className="mt-2 grid gap-1 text-sm sm:grid-cols-3">{feeds.map((f) => <label key={f.name} className="flex items-center gap-2"><input type="checkbox" name="feed" value={f.name} defaultChecked={!settings.disabledFeeds.includes(f.name)} />{f.name} <span className="text-xs text-muted">{f.type}</span></label>)}</div>
              <p className="mt-2 text-xs text-muted">Google Trends is not used: no permitted integration is configured.</p>
            </details>
            <details><summary className="cursor-pointer text-sm font-medium">Scoring weights</summary>
              <p className="mt-2 text-xs text-muted">Score = sum of (part × weight) ÷ sum of weights, using only the parts that could be measured.</p>
              <div className="mt-2 grid gap-3 sm:grid-cols-4">{scoreKeys.map((k) => <div key={k}><label className={labelCls} htmlFor={`w_${k}`}>{scoreLabels[k]}</label><input id={`w_${k}`} name={`w_${k}`} type="number" min={0} max={100} defaultValue={settings.weights[k]} className={fieldCls} /></div>)}</div>
            </details>
            <Submit>Save settings</Submit>
          </ActionForm>
        </Panel>
      )}
    </>
  );
}
