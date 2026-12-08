import { requirePage } from "@/lib/auth/session";
import { db } from "@/lib/prisma";
import { can, type Role } from "@/lib/auth/permissions";
import { ensureAutomations, workflows } from "@/lib/services/jobs/scheduler";
import { ActionForm, Submit } from "@/components/admin/forms";
import { Badge, PageTitle, Panel, fieldCls, labelCls } from "@/components/admin/ui";
import { retryJob, runWorkflow, saveAutomation } from "./actions";
import { ServerLimits } from "@/components/admin/server-limits";

const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const tone = { QUEUED: "info", RUNNING: "info", SUCCEEDED: "ok", FAILED: "warn", DEAD: "bad" } as const;

export default async function AutomationPage() {
  const user = await requirePage("seo.view");
  const manage = can(user.role as Role, "settings.automation");
  await ensureAutomations();
  const [rows, jobs] = await Promise.all([db().automation.findMany(), db().job.findMany({ orderBy: { createdAt: "desc" }, take: 40 })]);
  const when = (d?: Date | null) => (d ? `${d.toISOString().slice(0, 16).replace("T", " ")} UTC` : "—");
  return (
    <>
      <PageTitle title="Automation" description="Scheduled workflows. All start disabled. Times are UTC (IST = UTC + 5:30). The scheduler is driven by calling /api/cron/tick every few minutes — see the README." />
      <ServerLimits topics={["scheduler", "jobs", "drafts"]} />
      <div className="space-y-3">
        {workflows.map((w) => {
          const a = rows.find((r) => r.key === w.key);
          return (
            <Panel key={w.key}>
              <ActionForm action={saveAutomation} className="grid items-end gap-3 md:grid-cols-[1fr_auto_auto_auto_auto]">
                <input type="hidden" name="key" value={w.key} />
                <div><p className="font-medium">{w.label} <Badge>{(a?.cadence ?? w.cadence) === "INTERVAL" ? `every ${a?.everyMinutes ?? w.everyMinutes} min` : (a?.cadence ?? w.cadence).toLowerCase()}</Badge>{a && a.cadence !== w.cadence && <Badge tone="warn">saving switches to {w.cadence === "INTERVAL" ? `every ${w.everyMinutes} min` : w.cadence.toLowerCase()}</Badge>} {a?.enabled ? <Badge tone="ok">on</Badge> : <Badge>off</Badge>}</p><p className="text-sm text-muted">{w.description}</p>
                  <p className="mt-1 text-xs text-muted">Last run {when(a?.lastRunAt)} · next {a?.enabled ? when(a.nextRunAt) : "—"}</p></div>
                {w.cadence === "INTERVAL" ? <div><label className={labelCls} htmlFor={`e-${w.key}`}>Every (minutes)</label><input id={`e-${w.key}`} name="everyMinutes" type="number" min={15} max={1440} defaultValue={a?.everyMinutes ?? w.everyMinutes} disabled={!manage} className={`${fieldCls} w-24`} /></div> : <div><label className={labelCls} htmlFor={`h-${w.key}`}>Hour (UTC)</label><input id={`h-${w.key}`} name="hour" type="number" min={0} max={23} defaultValue={a?.hour ?? 3} disabled={!manage} className={`${fieldCls} w-20`} /></div>}
                {w.cadence === "WEEKLY" ? <div><label className={labelCls} htmlFor={`d-${w.key}`}>Day</label><select id={`d-${w.key}`} name="weekday" defaultValue={a?.weekday ?? 1} disabled={!manage} className={fieldCls}>{days.map((d, i) => <option key={d} value={i}>{d}</option>)}</select></div> : <input type="hidden" name="weekday" value={a?.weekday ?? 1} />}
                {w.cadence === "MONTHLY" ? <div><label className={labelCls} htmlFor={`m-${w.key}`}>Day of month</label><input id={`m-${w.key}`} name="monthDay" type="number" min={1} max={28} defaultValue={a?.monthDay ?? 1} disabled={!manage} className={`${fieldCls} w-20`} /></div> : <input type="hidden" name="monthDay" value={a?.monthDay ?? 1} />}
                {manage && <div className="flex items-center gap-3"><label className="flex items-center gap-2 text-sm"><input type="checkbox" name="enabled" defaultChecked={a?.enabled} />Enabled</label><Submit>Save</Submit></div>}
              </ActionForm>
              {manage && <ActionForm action={runWorkflow} className="mt-2"><input type="hidden" name="key" value={w.key} /><Submit variant="secondary" pendingText="Running…">Run now</Submit></ActionForm>}
            </Panel>
          );
        })}
      </div>
      <Panel title="Job history" description="Failed jobs retry automatically with growing delays (2, 4, 8… minutes). After the last attempt a notification is raised." className="mt-4">
        {jobs.length ? <ul className="space-y-2">{jobs.map((j) => (
          <li key={j.id} className="rounded-[10px] border border-line p-3 text-sm">
            <details><summary className="flex cursor-pointer flex-wrap items-center gap-2"><Badge tone={tone[j.status]}>{j.status.toLowerCase()}</Badge><span className="font-medium">{j.type}</span><span className="text-xs text-muted">{when(j.createdAt)} · attempt {j.attempts}/{j.maxAttempts}</span>{j.lastError && <span className="text-xs text-danger">{j.lastError.slice(0, 120)}</span>}</summary>
              <pre className="mt-2 max-h-64 overflow-auto rounded bg-mist p-3 text-xs whitespace-pre-wrap">{j.log || "No log."}</pre></details>
            {manage && ["DEAD", "FAILED"].includes(j.status) && <ActionForm action={retryJob} className="mt-2"><input type="hidden" name="id" value={j.id} /><Submit variant="secondary">Retry</Submit></ActionForm>}
          </li>))}</ul> : <p className="text-sm text-muted">No jobs have run yet.</p>}
      </Panel>
    </>
  );
}
