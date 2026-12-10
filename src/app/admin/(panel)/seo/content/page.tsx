import Link from "next/link";
import { requirePage } from "@/lib/auth/session";
import { db } from "@/lib/prisma";
import { can, type Role } from "@/lib/auth/permissions";
import { getWeeklyDrafts } from "@/lib/services/jobs/handlers";
import { ActionForm, Submit } from "@/components/admin/forms";
import { Badge, PageTitle, Panel, Table, fieldCls, labelCls, td, th } from "@/components/admin/ui";
import { createManual, draftFromPlan, saveWeeklyDrafts } from "./actions";
import { ServerLimits } from "@/components/admin/server-limits";

const tone = { DRAFT: "muted", IN_REVIEW: "warn", APPROVED: "info", PUBLISHED: "ok", REJECTED: "bad", ARCHIVED: "muted" } as const;

export default async function ContentPage() {
  const user = await requirePage("content.edit");
  const role = user.role as Role;
  const [articles, plans, weekly] = await Promise.all([
    db().article.findMany({ orderBy: { updatedAt: "desc" }, take: 100, include: { assignee: { select: { name: true } } } }),
    db().contentPlan.findMany({ where: { status: "PLANNED" }, orderBy: { createdAt: "asc" }, take: 20 }),
    getWeeklyDrafts(),
  ]);
  return (
    <>
      <PageTitle title="Content" description="AI drafts and manual articles. Nothing reaches the public site until a Content Manager or Super Admin publishes it." />
      <ServerLimits topics={["drafts", "ai"]} />
      <Panel title="Articles">
        {articles.length ? (
          <Table><thead><tr><th className={th}>Title</th><th className={th}>Status</th><th className={th}>Source</th><th className={th}>Quality</th><th className={th}>Assigned</th><th className={th}>Updated</th></tr></thead>
            <tbody className="divide-y divide-line">{articles.map((a) => { const q = a.qualityReport as { score?: number; passed?: boolean } | null; return (
              <tr key={a.id}><td className={td}><Link href={`/admin/seo/content/${a.id}`} className="font-medium text-royal hover:underline">{a.title}</Link></td>
                <td className={td}><Badge tone={tone[a.status]}>{a.status.replace("_", " ").toLowerCase()}</Badge></td><td className={td}>{a.source === "AI" ? "AI draft" : "Manual"}</td>
                <td className={td}>{q?.score != null ? <Badge tone={q.passed ? "ok" : "warn"}>{q.score}/100</Badge> : "—"}</td><td className={td}>{a.assignee?.name ?? "—"}</td><td className={td}>{a.updatedAt.toISOString().slice(0, 10)}</td></tr>); })}</tbody></Table>
        ) : <p className="text-sm text-muted">No CMS articles yet. Draft one from a planned topic below or write one manually.</p>}
      </Panel>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {can(role, "content.generate") && (
          <Panel title="Draft with AI" description="Each draft goes to review — never straight to the site.">
            {plans.length ? <ul className="space-y-3">{plans.map((p) => (
              <li key={p.id} className="flex items-start justify-between gap-3 text-sm"><span>{p.topic}<span className="block text-xs text-muted">{p.angle}</span></span>
                <ActionForm action={draftFromPlan}><input type="hidden" name="planId" value={p.id} /><Submit variant="secondary" pendingText="Drafting…">Draft</Submit></ActionForm></li>))}</ul>
              : <p className="text-sm text-muted">No planned topics. Plan some from Keywords.</p>}
          </Panel>
        )}
        <div className="space-y-4">
          <Panel title="Write manually">
            <ActionForm action={createManual} className="flex flex-wrap items-end gap-3">
              <div className="min-w-48 flex-1"><label className={labelCls} htmlFor="t">Working title</label><input id="t" name="title" required className={fieldCls} /></div><Submit>Create</Submit>
            </ActionForm>
          </Panel>
          {can(role, "settings.automation") && (
            <Panel title="Weekly AI drafts" description="How many drafts the weekly automation prepares. Set 0 to pause. Drafts always wait for approval.">
              <ActionForm action={saveWeeklyDrafts} className="flex items-end gap-3">
                <div><label className={labelCls} htmlFor="w">Drafts per week</label><input id="w" name="weeklyDrafts" type="number" min={0} max={10} defaultValue={weekly} className={`${fieldCls} w-28`} /></div><Submit>Save</Submit>
              </ActionForm>
            </Panel>
          )}
        </div>
      </div>
    </>
  );
}
