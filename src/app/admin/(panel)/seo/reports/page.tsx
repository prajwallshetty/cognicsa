import { requirePage } from "@/lib/auth/session";
import { db } from "@/lib/prisma";
import { ActionForm, Submit } from "@/components/admin/forms";
import { PageTitle, Panel, Table, fieldCls, labelCls, td, th } from "@/components/admin/ui";
import { createReport } from "./actions";

const defaultRange = () => ({ to: new Date().toISOString().slice(0, 10), from: new Date(Date.now() - 28 * 86_400_000).toISOString().slice(0, 10) });

export default async function ReportsPage() {
  await requirePage("seo.reports");
  const reports = await db().report.findMany({ orderBy: { createdAt: "desc" }, take: 50 });
  const { to, from } = defaultRange();
  return (
    <>
      <PageTitle title="Reports" description="Reports contain only data that exists: sections for sources that are not connected say so instead of showing numbers. Daily, weekly and monthly executive reports are created by the Automation schedule from stored data; “Not available” means the source is not connected." />
      <Panel title="Create a report">
        <ActionForm action={createReport} className="flex flex-wrap items-end gap-3">
          <div><label className={labelCls} htmlFor="from">From</label><input id="from" name="from" type="date" defaultValue={from} required className={fieldCls} /></div>
          <div><label className={labelCls} htmlFor="to">To</label><input id="to" name="to" type="date" defaultValue={to} required className={fieldCls} /></div>
          <Submit pendingText="Building…">Generate</Submit>
        </ActionForm>
      </Panel>
      <Panel title="Generated reports" className="mt-4">
        {reports.length ? <Table><thead><tr><th className={th}>Period</th><th className={th}>Type</th><th className={th}>Created</th><th className={th}>Download</th></tr></thead>
          <tbody className="divide-y divide-line">{reports.map((r) => <tr key={r.id}><td className={td}>{r.periodFrom.toISOString().slice(0, 10)} → {r.periodTo.toISOString().slice(0, 10)}</td><td className={td}>{r.kind}</td><td className={td}>{r.createdAt.toISOString().slice(0, 16).replace("T", " ")}</td>
            <td className={`${td} space-x-3`}>{["daily", "weekly", "executive"].includes(r.kind) && <a className="text-royal hover:underline" href={`/admin/seo/reports/${r.id}`}>View</a>}<a className="text-royal hover:underline" href={`/api/admin/reports/${r.id}?format=pdf`}>PDF</a><a className="text-royal hover:underline" href={`/api/admin/reports/${r.id}?format=csv`}>CSV</a></td></tr>)}</tbody></Table>
          : <p className="text-sm text-muted">No reports yet.</p>}
      </Panel>
    </>
  );
}
