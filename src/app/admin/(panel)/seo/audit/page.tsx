import { requirePage } from "@/lib/auth/session";
import { db } from "@/lib/prisma";
import { can, type Role } from "@/lib/auth/permissions";
import { ActionForm, Submit } from "@/components/admin/forms";
import { Badge, NotConnected, PageTitle, Panel, Table, severityTone, td, th } from "@/components/admin/ui";
import { ProposalList } from "../proposals";
import { startCrawl } from "./actions";

const order = ["CRITICAL", "HIGH", "MEDIUM", "LOW"];

export default async function AuditPage({ searchParams }: PageProps<"/admin/seo/audit">) {
  const user = await requirePage("seo.audit");
  const sp = await searchParams;
  const sevFilter = typeof sp.severity === "string" ? sp.severity : undefined;
  const run = await db().auditRun.findFirst({ where: { status: "DONE" }, orderBy: { startedAt: "desc" } });
  const PAGE = 100;
  const pageNo = Math.max(1, parseInt(typeof sp.page === "string" ? sp.page : "1", 10) || 1);
  // Most severe first, at most 100 rows per request (the first 100 across severities, or page through one severity).
  const sevs = sevFilter ? [sevFilter] : order;
  const issues = run ? (await Promise.all(sevs.map((sev) => db().auditIssue.findMany({ where: { runId: run.id, severity: sev }, orderBy: [{ code: "asc" }, { id: "asc" }], take: PAGE, skip: sevFilter ? (pageNo - 1) * PAGE : 0 })))).flat().slice(0, PAGE) : [];
  const counts = run ? await db().auditIssue.groupBy({ by: ["severity"], where: { runId: run.id }, _count: true }) : [];
  const runs = await db().auditRun.findMany({ orderBy: { startedAt: "desc" }, take: 6 });
  return (
    <>
      <PageTitle title="Site audit" description="A crawler checks every page it can reach from the sitemap: metadata, headings, links, redirects, canonicals, images, structured data, speed and orphans. Fixes are proposed — never applied without approval.">
        {can(user.role as Role, "seo.audit") && <ActionForm action={startCrawl}><Submit pendingText="Crawling… (can take a minute)">Run crawl now</Submit></ActionForm>}
      </PageTitle>
      {!run ? <NotConnected what="Audit results" hint="No crawl has completed yet. Run one now, or enable the weekly crawl under Automation." /> : (
        <>
          {(() => { const h = (run.summary as { health?: { score: number; pagesWithSevereIssues: number; pagesCrawled: number; basis: string } | null } | null)?.health; return h ? <p className="mb-2 text-sm" data-health><strong>Technical health: {h.score}%</strong> <span className="text-muted">— {h.pagesCrawled - h.pagesWithSevereIssues} of {h.pagesCrawled} crawled pages have no critical or high issue. {h.basis}</span></p> : <p className="mb-2 text-sm text-muted" data-health>No technical health score: this crawl reached no pages.</p>; })()}
          <p className="mb-3 text-sm text-muted">Last crawl {run.finishedAt?.toISOString().slice(0, 16).replace("T", " ")} UTC · {run.pagesCrawled} pages · {run.baseUrl}</p>
          <div className="mb-4 flex flex-wrap gap-2">
            <a href="?" className="rounded-full border border-line px-3 py-1 text-xs">All</a>
            {order.map((s) => <a key={s} href={`?severity=${s}`} className="rounded-full border border-line px-3 py-1 text-xs"><Badge tone={severityTone(s)}>{counts.find((c) => c.severity === s)?._count ?? 0} {s.toLowerCase()}</Badge></a>)}
          </div>
          <Panel title={`Issues (${sevFilter ? (counts.find((c) => c.severity === sevFilter)?._count ?? 0) : counts.reduce((a, c) => a + c._count, 0)})`} description={issues.length >= PAGE ? `Showing ${sevFilter ? `${(pageNo - 1) * PAGE + 1}–${(pageNo - 1) * PAGE + issues.length}` : "the first 100, most severe first"}. Filter by severity to page through the rest.` : undefined}>
            {issues.length ? <Table><thead><tr><th className={th}>Severity</th><th className={th}>Issue</th><th className={th}>URL</th><th className={th}>How to fix</th></tr></thead>
              <tbody className="divide-y divide-line">{issues.map((i) => <tr key={i.id}><td className={td}><Badge tone={severityTone(i.severity)}>{i.severity.toLowerCase()}</Badge></td><td className={td}>{i.message}</td><td className={`${td} break-all text-xs`}>{i.url}</td><td className={`${td} text-muted`}>{i.recommendation}</td></tr>)}</tbody></Table>
              : <p className="text-sm text-muted">No issues found for this filter.</p>}
            {sevFilter && (pageNo > 1 || issues.length === PAGE) && <p className="mt-3 flex gap-2 text-xs">{pageNo > 1 && <a className="rounded-full border border-line px-3 py-1" href={`?severity=${sevFilter}&page=${pageNo - 1}`}>Previous</a>}{issues.length === PAGE && <a className="rounded-full border border-line px-3 py-1" href={`?severity=${sevFilter}&page=${pageNo + 1}`}>Next</a>}</p>}
          </Panel>
        </>
      )}
      <Panel title="Proposed fixes" description="Generated from the audit. Edit the text if you like, then approve to apply it to the live page." className="mt-4"><ProposalList origin="AUDIT" canEdit={can(user.role as Role, "seo.optimizer")} /></Panel>
      <Panel title="Crawl history" className="mt-4"><ul className="space-y-1 text-sm text-muted">{runs.map((r) => <li key={r.id}>{r.startedAt.toISOString().slice(0, 16).replace("T", " ")} UTC · {r.status.toLowerCase()} · {r.pagesCrawled} pages</li>)}</ul></Panel>
    </>
  );
}
