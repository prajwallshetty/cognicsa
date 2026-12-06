import { requirePage } from "@/lib/auth/session";
import { can, type Role } from "@/lib/auth/permissions";
import { db } from "@/lib/prisma";
import { ActionForm, Submit } from "@/components/admin/forms";
import { Badge, PageTitle, Panel, Table, td, th } from "@/components/admin/ui";
import type { Finding } from "@/lib/services/growth/refresh";
import { GrowthTabs } from "../parts";
import { proposeArticleRefresh, restoreArticle, runWorkflow } from "../actions";

export default async function Refresh() {
  const user = await requirePage("growth.view");
  const canManage = can(user.role as Role, "growth.manage"), canRestore = can(user.role as Role, "content.publish");
  const [reviews, articles] = await Promise.all([db().articleReview.findMany({ orderBy: { score: "asc" } }), db().article.findMany({ where: { revisions: { some: {} } }, include: { revisions: { orderBy: { version: "desc" }, take: 8 } }, take: 30, orderBy: { updatedAt: "desc" } })]);
  return (
    <>
      <PageTitle title="Content refresh" description="Published articles are inspected for outdated or broken references, thin or weak sections, missing examples and course links, mismatches with course data, and real search queries they do not answer. Revisions preserve existing content, are reviewed as a diff, and can be rolled back.">
        {canManage && <ActionForm action={runWorkflow}><input type="hidden" name="type" value="content_refresh_scan" /><Submit pendingText="Scanning…">Scan articles</Submit></ActionForm>}
      </PageTitle>
      <GrowthTabs current="/admin/seo/growth/refresh" />
      <Panel title="Review results" description="Score is 100 minus weighted findings. Checks that need data (queries, link health) only run when that data exists.">
        {reviews.length ? (
          <div className="space-y-3">
            {reviews.map((r) => { const fs = r.findings as Finding[]; return (
              <details key={r.slug} className="rounded-[10px] border border-line px-4 py-3" open={r.score < 60}>
                <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 text-sm"><span className="font-medium">{r.slug}</span><span className="flex items-center gap-2"><Badge tone={r.score < 60 ? "bad" : r.score < 80 ? "warn" : "ok"}>{r.score}/100</Badge><span className="text-xs text-muted">{fs.length} finding(s) · checked {r.checkedAt.toISOString().slice(0, 10)}</span></span></summary>
                <ul className="mt-3 space-y-1.5 text-sm">{fs.map((f, i) => <li key={i}><Badge tone={f.severity === "HIGH" ? "bad" : f.severity === "MEDIUM" ? "warn" : "muted"}>{f.code}</Badge> {f.message}{f.detail?.length ? <span className="text-xs text-muted"> — {f.detail.slice(0, 5).join(", ")}</span> : null}</li>)}</ul>
                {canManage && fs.length > 0 && <ActionForm action={proposeArticleRefresh} className="mt-3"><input type="hidden" name="slug" value={r.slug} /><Submit variant="secondary" pendingText="Writing revision…">Generate revision for approval</Submit></ActionForm>}
              </details>
            ); })}
          </div>
        ) : <p className="text-sm text-muted">No scan has run yet.</p>}
      </Panel>
      <Panel title="Revision history & rollback" className="mt-4" description="Every refresh stores a before and after snapshot. Restoring creates a new revision, so history is never lost.">
        {articles.length ? articles.map((a) => (
          <div key={a.id} className="mb-4"><h3 className="text-sm font-semibold">{a.title} <span className="font-normal text-muted">/blog/{a.slug}</span></h3>
            <Table className="mt-2"><thead><tr><th className={th}>Version</th><th className={th}>Note</th><th className={th}>By</th><th className={th}>Date</th><th className={th} /></tr></thead><tbody className="divide-y divide-line">{a.revisions.map((rv) => <tr key={rv.id}><td className={td}>v{rv.version}</td><td className={td}>{rv.note}</td><td className={td}>{rv.authorEmail}</td><td className={td}>{rv.createdAt.toISOString().slice(0, 16).replace("T", " ")}</td><td className={td}>{canRestore && rv.version !== a.revisions[0].version && <ActionForm action={restoreArticle}><input type="hidden" name="articleId" value={a.id} /><input type="hidden" name="version" value={rv.version} /><Submit variant="secondary">Restore</Submit></ActionForm>}</td></tr>)}</tbody></Table></div>
        )) : <p className="text-sm text-muted">No revisions yet.</p>}
      </Panel>
    </>
  );
}
