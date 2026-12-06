import Link from "next/link";
import { requirePage } from "@/lib/auth/session";
import { can, type Role } from "@/lib/auth/permissions";
import { growthDashboard } from "@/lib/services/growth/dashboard";
import { stages } from "@/lib/services/growth/brain";
import { modeLabels } from "@/lib/services/growth/settings";
import { ActionForm, Submit } from "@/components/admin/forms";
import { Badge, NotConnected, PageTitle, Panel, Sparkline, Stat, Table, fieldCls, labelCls, td, th } from "@/components/admin/ui";
import { GrowthTabs, fmt, pct, verdictTone } from "./parts";
import { runWorkflow, setLeadStatus } from "./actions";

const dl = (d: { cur: number; prev: number; pct: number | null }) => (d.pct == null ? "No previous period to compare" : `${pct(d.pct)} vs previous 28 days`);

export default async function GrowthDashboard() {
  const user = await requirePage("growth.view");
  const canManage = can(user.role as Role, "growth.manage");
  const d = await growthDashboard();
  const plan = d.plan?.summary as { stages: { stage: string; note: string }[]; dataNotes: string[]; skipped: string[]; top: { id: string; title: string; priority: number }[] } | undefined;
  const sev = d.audit?.bySeverity ?? {};
  return (
    <>
      <PageTitle title="SEO Growth Engine" description={`Mode ${d.autonomy.mode} — ${modeLabels[d.autonomy.mode]}. Figures come from Search Console, GA4, the crawler and enquiry records; anything unavailable is shown as unavailable, never estimated.`}>
        {canManage && <ActionForm action={runWorkflow}><input type="hidden" name="type" value="daily_monitor" /><Submit pendingText="Analysing…">Run SEO Brain now</Submit></ActionForm>}
      </PageTitle>
      <GrowthTabs current="/admin/seo/growth" />

      <Panel title="Continuous improvement loop" description="The same ten stages run every day on the server. Humans decide at APPROVE.">
        <ol className="grid gap-2 sm:grid-cols-5" aria-label="Workflow stages">
          {stages.map((s, i) => { const n = plan?.stages.find((x) => x.stage === s); return (
            <li key={s} className="rounded-[10px] border border-line p-2.5 text-xs"><span className="font-semibold text-navy-900">{i + 1}. {s}</span><p className="mt-1 text-muted">{n?.note ?? "Not run yet"}</p></li>
          ); })}
        </ol>
      </Panel>

      <Panel title="Today’s SEO action plan" className="mt-4" description={d.plan ? `Generated ${d.plan.createdAt.toISOString().slice(0, 16).replace("T", " ")} UTC` : undefined}>
        {d.plan ? (<>
          <p className="text-sm">{d.plan.narrative}</p>
          {plan?.top?.length ? <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm">{plan.top.map((t) => <li key={t.id}><Link className="text-royal hover:underline" href="/admin/seo/growth/queue">{t.title}</Link> <span className="text-muted">— priority {t.priority}</span></li>)}</ol> : <p className="mt-3 text-sm text-muted">No open recommendations.</p>}
          {plan?.dataNotes?.length ? <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-muted">{plan.dataNotes.map((n, i) => <li key={i}>{n}</li>)}</ul> : null}
          {plan?.skipped?.length ? <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-[#9a6200]">{plan.skipped.map((n, i) => <li key={i}>{n}</li>)}</ul> : null}
        </>) : <p className="text-sm text-muted">No plan yet. {canManage ? "Press “Run SEO Brain now”, or enable the daily workflow under Automation." : "An SEO manager can run the SEO Brain."}</p>}
      </Panel>

      <h2 className="mt-6 mb-3 font-display text-lg font-semibold">Organic performance</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {d.performance ? (<>
          <Stat label="Clicks (28d)" value={fmt(d.performance.clicks.cur)} sub={dl(d.performance.clicks)} />
          <Stat label="Impressions (28d)" value={fmt(d.performance.impressions.cur)} sub={dl(d.performance.impressions)} />
          <Stat label="CTR" value={`${(d.performance.ctr.cur * 100).toFixed(2)}%`} sub={`previous ${(d.performance.ctr.prev * 100).toFixed(2)}%`} />
          <Stat label="Avg. position" value={d.performance.position.cur.toFixed(1)} sub={`previous ${d.performance.position.prev.toFixed(1)}`} />
        </>) : ["Clicks", "Impressions", "CTR", "Avg. position"].map((l) => <Stat key={l} label={l} unavailable="Search Console not connected" />)}
        {d.organic ? <Stat label="Organic sessions (28d)" value={fmt(d.organic.sessions.cur)} sub={dl(d.organic.sessions)} /> : <Stat label="Organic sessions" unavailable="GA4 not connected" />}
        <Stat label="Organic enquiries (90d)" value={fmt(d.leads.organic)} sub={`${fmt(d.leads.total)} enquiries in total`} />
        <Stat label="Pending approvals" value={d.counts.pending} sub={`${d.counts.approved} approved, awaiting execution`} />
        <Stat label="Experiments running" value={d.experiments.running} />
      </div>
      {d.trend.length > 1 && <Panel title="Daily clicks, last ~16 weeks" className="mt-4"><Sparkline values={d.trend.map((t) => t.clicks)} /><p className="mt-1 text-xs text-muted">{d.trend[0].date} → {d.trend.at(-1)!.date}. Most recent {3} days are incomplete in Search Console.</p></Panel>}
      {!d.hasGsc && <div className="mt-4"><NotConnected what="Historical performance" hint="Connect Search Console under Integrations; the Brain then analyses real queries and pages." /></div>}

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel title="Declining pages" description="Clicks, last 28 days vs the previous 28 (Search Console).">
          {d.declining.length ? <Table><thead><tr><th className={th}>Page</th><th className={th}>Before</th><th className={th}>Now</th></tr></thead><tbody className="divide-y divide-line">{d.declining.map((r) => <tr key={r.page}><td className={`${td} break-all`}>{r.page}</td><td className={td}>{r.before}</td><td className={td}>{r.after}</td></tr>)}</tbody></Table> : <p className="text-sm text-muted">{d.hasGsc ? "No page lost 20%+ of its clicks (minimum 5 clicks before)." : "Unavailable without Search Console data."}</p>}
        </Panel>
        <Panel title="Refresh opportunities" description="Lowest-scoring articles from the latest content review." action={<Link href="/admin/seo/growth/refresh" className="text-sm text-royal hover:underline">Open</Link>}>
          {d.reviews.length ? <ul className="space-y-1.5 text-sm">{d.reviews.map((r) => <li key={r.slug} className="flex justify-between gap-3"><span className="truncate">{r.slug}</span><Badge tone={r.score < 60 ? "bad" : r.score < 80 ? "warn" : "ok"}>{r.score}/100</Badge></li>)}</ul> : <p className="text-sm text-muted">No articles reviewed yet. Run “Scan articles” on the Content refresh page.</p>}
        </Panel>
        <Panel title="Technical health" description={d.audit ? `Latest crawl ${d.audit.at.toISOString().slice(0, 10)} · ${d.audit.pages} pages` : undefined}>
          {d.audit ? <div className="flex flex-wrap gap-2 text-sm">{["CRITICAL", "HIGH", "MEDIUM", "LOW"].map((s) => <Badge key={s} tone={s === "CRITICAL" ? "bad" : s === "HIGH" ? "warn" : "muted"}>{s.toLowerCase()}: {sev[s] ?? 0}</Badge>)}<Link href="/admin/seo/audit" className="ml-2 text-royal hover:underline">Full audit</Link></div> : <p className="text-sm text-muted">No crawl has been run yet.</p>}
          {d.failedJobs > 0 && <p className="mt-3 text-sm text-danger">{d.failedJobs} automation job(s) failed in the last 7 days.</p>}
        </Panel>
        <Panel title="Pending approvals" action={<Link href="/admin/seo/growth/queue" className="text-sm text-royal hover:underline">Open queue</Link>}>
          {d.open.length ? <ul className="space-y-1.5 text-sm">{d.open.filter((a) => ["PROPOSED", "PREPARED", "APPROVED"].includes(a.status)).slice(0, 6).map((a) => <li key={a.id} className="flex justify-between gap-3"><span className="truncate">{a.title}</span><Badge tone="info">{a.status}</Badge></li>)}</ul> : <p className="text-sm text-muted">Nothing waiting.</p>}
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel title="Actions that improved performance" description="Measured against the rest of the site. Association, not proof of causation.">
          {d.improved.length ? <ul className="space-y-2 text-sm">{d.improved.map((a) => <li key={a.id}><Badge tone="ok">IMPROVED</Badge> {a.title}</li>)}</ul> : <p className="text-sm text-muted">No improvements measured yet.</p>}
        </Panel>
        <Panel title="Actions that did not improve" description="Includes worsened, no clear change and inconclusive results.">
          {d.notImproved.length ? <ul className="space-y-2 text-sm">{d.notImproved.map((a) => { const o = a.outcome as { verdict?: string } | null; return <li key={a.id}><Badge tone={verdictTone(o?.verdict)}>{(o?.verdict ?? "").replace("_", " ")}</Badge> {a.title}</li>; })}</ul> : <p className="text-sm text-muted">None measured yet.</p>}
        </Panel>
      </div>

      <Panel title="Completed actions" className="mt-4">
        {d.completed.length ? <Table><thead><tr><th className={th}>Action</th><th className={th}>Executed</th><th className={th}>Status</th><th className={th}>Result</th></tr></thead><tbody className="divide-y divide-line">{d.completed.map((a) => { const o = a.outcome as { verdict?: string } | null; return <tr key={a.id}><td className={td}>{a.title}</td><td className={td}>{a.executedAt?.toISOString().slice(0, 10)}</td><td className={td}>{a.status}</td><td className={td}>{o?.verdict ? <Badge tone={verdictTone(o.verdict)}>{o.verdict.replace("_", " ")}</Badge> : <span className="text-muted">pending measurement</span>}</td></tr>; })}</tbody></Table> : <p className="text-sm text-muted">No action has been executed yet.</p>}
      </Panel>

      <Panel title="What the system has learned" className="mt-4" description="Only conclusive, unconfounded results change future priorities (needs 3+ per type).">
        {d.learning.length ? <Table><thead><tr><th className={th}>Type</th><th className={th}>Measured</th><th className={th}>Improved</th><th className={th}>No change / worse</th><th className={th}>Inconclusive</th><th className={th}>Priority weight</th></tr></thead><tbody className="divide-y divide-line">{d.learning.map((k) => <tr key={k.kind}><td className={td}>{k.kind.replaceAll("_", " ")}</td><td className={td}>{k.measured}</td><td className={td}>{k.improved}</td><td className={td}>{k.noChange + k.worsened}</td><td className={td}>{k.inconclusive}</td><td className={td}>{k.successRate == null ? "×1.00 (not enough data)" : `×${k.multiplier.toFixed(2)}`}</td></tr>)}</tbody></Table> : <p className="text-sm text-muted">No measured outcomes yet; priorities use default weights.</p>}
      </Panel>

      <Panel title="Organic enquiries and admissions" className="mt-4" description="Enquiry records hold only a reference, course, page and traffic channel — no personal data. Mark outcomes by the reference included in the enquiry email.">
        <div className="grid gap-3 sm:grid-cols-4">{(["NEW", "QUALIFIED", "ADMITTED", "LOST"] as const).map((s) => <Stat key={s} label={s.toLowerCase()} value={`${d.leads.organicByStatus[s] ?? 0} organic`} sub={`${d.leads.all[s] ?? 0} from all channels`} />)}</div>
        {canManage && (
          <ActionForm action={setLeadStatus} className="mt-4 flex flex-wrap items-end gap-3" resetOnSuccess>
            <div><label className={labelCls} htmlFor="ref">Enquiry reference</label><input id="ref" name="ref" placeholder="L-1A2B3C4D" className={fieldCls} required /></div>
            <div><label className={labelCls} htmlFor="status">Outcome</label><select id="status" name="status" className={fieldCls}><option>NEW</option><option>COUNSELLING</option><option>QUALIFIED</option><option>REGISTERED</option><option>ADMITTED</option><option>LOST</option></select></div>
            <Submit variant="secondary">Update</Submit>
          </ActionForm>
        )}
      </Panel>

      <Panel title="AI usage this month" className="mt-4">
        <p className="text-sm">{fmt(d.usage.calls)} calls · {fmt(d.usage.tokens)} tokens{d.usage.limitTokens ? ` of ${fmt(d.usage.limitTokens)} limit` : " (no token limit set)"} · cost {d.usage.unpriced ? "partly unpriced" : `$${d.usage.cost.toFixed(2)}${d.usage.limitUsd ? ` of $${d.usage.limitUsd} limit` : ""}`}. Daily run is capped at {d.autonomy.maxLlmPerRun} AI calls.</p>
      </Panel>
    </>
  );
}
