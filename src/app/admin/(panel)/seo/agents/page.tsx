import Link from "next/link";
import { requirePage } from "@/lib/auth/session";
import { db } from "@/lib/prisma";
import { agents } from "@/lib/seo/agents";
import { workflows } from "@/lib/services/jobs/scheduler";
import { quotaOverview } from "@/lib/integrations/ai/quota";
import { automationConfig, modeCeilingLabel } from "@/lib/services/system/automation-config";
import { Badge, PageTitle, Panel, Stat, Table, td, th } from "@/components/admin/ui";

export const metadata = { title: "Autonomous agents" };
const when = (d: Date | null | undefined) => (d ? `${d.toISOString().slice(0, 16).replace("T", " ")} UTC` : "never");

const weekAgo = () => new Date(Date.now() - 7 * 86_400_000);

export default async function AgentsPage() {
  await requirePage("seo.view");
  const cfg = automationConfig();
  const week = weekAgo();
  const [autos, jobs, deferred, failed, ok, props, links, review, kwTotal, kwNew, kwArch, drafts, maint, quota, running] = await Promise.all([
    db().automation.findMany(),
    db().job.findMany({ where: { createdAt: { gte: week } }, orderBy: { createdAt: "desc" }, take: 400, select: { type: true, status: true, finishedAt: true, lastError: true, createdAt: true } }),
    db().job.count({ where: { status: "QUEUED", lastError: { startsWith: "Waiting for " } } }),
    db().job.count({ where: { status: "DEAD", finishedAt: { gte: week } } }),
    db().job.count({ where: { status: "SUCCEEDED", finishedAt: { gte: week } } }),
    db().seoProposal.count({ where: { status: "PENDING" } }),
    db().linkSuggestion.count({ where: { status: "PENDING" } }),
    db().article.count({ where: { status: "IN_REVIEW" } }),
    db().keyword.count({ where: { status: { notIn: ["IGNORED", "ARCHIVED"] } } }),
    db().keyword.count({ where: { status: "NEW", createdAt: { gte: week } } }),
    db().keyword.count({ where: { status: "ARCHIVED" } }),
    db().article.count({ where: { source: "AI", status: { in: ["DRAFT", "IN_REVIEW"] } } }),
    db().setting.findUnique({ where: { key: "maintenance" } }),
    quotaOverview(),
    db().job.count({ where: { status: "RUNNING" } }),
  ]);
  const mi = (maint?.value as { at?: string; issues?: string[] } | undefined) ?? {};
  const autoBy = new Map(autos.map((a) => [a.key, a]));
  const lastJob = (type: string) => jobs.find((j) => j.type === type);
  return (
    <>
      <PageTitle title="Autonomous agents" description="Ten agents share ONE scheduler, ONE job queue and ONE quota manager. They prepare work automatically; anything that changes the live website waits for approval." />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Jobs succeeded (7 days)" value={ok} />
        <Stat label="Jobs failed (7 days)" value={failed} sub={failed ? <Link href="/admin/seo/automations" className="text-royal hover:underline">see Automation</Link> : undefined} />
        <Stat label="Waiting for provider quota" value={deferred} sub="resume automatically" />
        <Stat label="Running now" value={running} />
        <Stat label="Pending approvals" value={props + links + review} sub={`${props} metadata · ${links} links · ${review} drafts`} />
        <Stat label="Active keywords" value={kwTotal} sub={`${kwNew} new this week · ${kwArch} archived`} />
        <Stat label="AI drafts awaiting review" value={drafts} />
        <Stat label="Provider pauses" value={quota.filter((q) => q.state?.blockedUntil && q.state.blockedUntil > new Date()).length} sub={<Link href="/admin/seo/ai-usage" className="text-royal hover:underline">AI provider usage</Link>} />
      </div>
      <p className="mt-3 text-xs text-muted">Autonomy: {cfg.modeCeiling ? `server ceiling ${modeCeilingLabel[cfg.modeCeiling]}` : "no server ceiling (SEO_AUTOMATION_MODE unset)"}. Scheduled automations are {cfg.enabled ? "allowed" : "DISABLED by SEO_AUTOMATION_ENABLED=false"}; individual workflows stay off until enabled on the Automation page.</p>

      {agents.map((a) => (
        <Panel key={a.key} title={a.name} className="mt-4" action={<Badge tone={a.implemented === "full" ? "ok" : "warn"}>{a.implemented === "full" ? "implemented" : "partially implemented"}</Badge>} description={a.does}>
          {a.note && <p className="mb-2 text-xs text-muted">{a.note}</p>}
          <p className="mb-2 text-xs text-muted">Uses: {a.providers.length ? a.providers.join(", ") : "no AI providers (database and rules only)"}</p>
          <Table><thead><tr><th className={th}>Workflow</th><th className={th}>Schedule</th><th className={th}>Last run</th><th className={th}>Result</th></tr></thead>
            <tbody className="divide-y divide-line">{a.workflows.map((k) => {
              const w = workflows.find((x) => x.key === k), au = autoBy.get(k), lj = lastJob(k);
              return (
                <tr key={k} data-workflow={k}><td className={td}>{w?.label ?? k}</td>
                  <td className={td}>{au?.enabled ? <Badge tone="ok">on</Badge> : <Badge tone="muted">off</Badge>}<span className="block text-xs text-muted">{w ? (w.cadence === "INTERVAL" ? `every ${au?.everyMinutes ?? w.everyMinutes} min` : w.cadence.toLowerCase()) : ""}{au?.enabled && au.nextRunAt ? ` · next ${when(au.nextRunAt)}` : ""}</span></td>
                  <td className={td}>{when(lj?.finishedAt ?? lj?.createdAt)}</td>
                  <td className={td}>{lj ? <Badge tone={lj.status === "SUCCEEDED" ? "ok" : lj.status === "DEAD" ? "bad" : lj.lastError?.startsWith("Waiting for") ? "warn" : "muted"}>{lj.lastError?.startsWith("Waiting for") ? "waiting for quota" : lj.status.toLowerCase()}</Badge> : <span className="text-subtle">no run in 7 days</span>}{lj?.lastError && <span className="block text-xs text-muted">{lj.lastError.slice(0, 140)}</span>}</td></tr>);
            })}</tbody></Table>
        </Panel>
      ))}

      <Panel title="Maintenance findings" description={mi.at ? `Last check ${when(new Date(mi.at))}` : "The SEO maintenance check has not run yet."} className="mt-4">
        {mi.issues?.length ? <ul className="list-disc space-y-1 pl-5 text-sm">{mi.issues.map((i) => <li key={i}>{i}</li>)}</ul> : <p className="text-sm text-muted">{mi.at ? "No issues found." : "Enable “SEO maintenance checks” on the Automation page, or run it once."}</p>}
      </Panel>
    </>
  );
}
