import Link from "next/link";
import { requirePage } from "@/lib/auth/session";
import { listSubmissions } from "@/lib/cms/forms";
import { SUBMISSION_STATUSES } from "@/lib/cms/form-rules";
import { db } from "@/lib/prisma";
import { PageTitle, Panel, Badge, fieldCls, labelCls } from "@/components/admin/ui";
import { ActionForm, Submit } from "@/components/admin/forms";
import { updateSubmissionAction } from "../actions";

export default async function Submissions({ searchParams }: PageProps<"/admin/cms/submissions">) {
  await requirePage("cms.submissions");
  const sp = await searchParams;
  const q = String(sp.q ?? ""), status = String(sp.status ?? ""), formId = String(sp.form ?? ""), page = Math.max(1, Number(sp.page) || 1);
  const [{ rows, total, take }, forms] = await Promise.all([listSubmissions({ q, status, formId, page }), db().cmsForm.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" }, take: 100 })]);
  const pages = Math.max(1, Math.ceil(total / take));
  const link = (p: number) => `/admin/cms/submissions?${new URLSearchParams({ ...(q && { q }), ...(status && { status }), ...(formId && { form: formId }), page: String(p) })}`;
  const exp = `/api/admin/cms/submissions/export?${new URLSearchParams({ ...(status && { status }), ...(formId && { form: formId }) })}`;
  return (
    <>
      <PageTitle title="Submissions" description="Enquiries from CMS forms. These contain personal data — handle them under your privacy policy. Spam-scored items are flagged, not deleted.">
        <a href={exp} className="rounded-full border border-line-strong px-4 py-2 text-sm hover:border-royal">Export CSV</a>
      </PageTitle>
      <Panel>
        <form className="mb-3 flex flex-wrap gap-2" role="search">
          <input name="q" defaultValue={q} placeholder="Search text, notes or assignee" aria-label="Search submissions" className={`${fieldCls} max-w-xs`} />
          <select name="status" defaultValue={status} aria-label="Status" className={`${fieldCls} max-w-[11rem]`}><option value="">All statuses</option>{SUBMISSION_STATUSES.map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}</select>
          <select name="form" defaultValue={formId} aria-label="Form" className={`${fieldCls} max-w-[12rem]`}><option value="">All forms</option>{forms.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select>
          <button className="h-9 rounded-full border border-line-strong px-4 text-sm">Filter</button>
        </form>
        {rows.length ? <ul className="divide-y divide-line">{rows.map((r) => {
          const data = r.data as Record<string, string>;
          return (
            <li key={r.id} className="py-3"><details>
              <summary className="flex cursor-pointer flex-wrap items-center gap-3 text-sm"><Badge tone={r.status === "NEW" ? "warn" : r.status === "SPAM" ? "bad" : r.status === "CONVERTED" ? "ok" : "muted"}>{r.status.replace("_", " ")}</Badge><span className="font-medium">{data.name || data.email || "(no name)"}</span><span className="text-muted">{r.form.name} · {r.createdAt.toISOString().slice(0, 16).replace("T", " ")}</span>{r.spamScore >= 3 && <Badge tone="bad">Spam score {r.spamScore}</Badge>}{r.assigneeEmail && <span className="text-xs text-muted">→ {r.assigneeEmail}</span>}</summary>
              <div className="mt-3 grid gap-4 lg:grid-cols-2">
                <dl className="space-y-1 text-sm">{Object.entries(data).map(([k, v]) => <div key={k}><dt className="text-xs text-muted">{k}</dt><dd className="whitespace-pre-wrap break-words">{v}</dd></div>)}{r.sourcePage && <div><dt className="text-xs text-muted">Source page</dt><dd>{r.sourcePage}</dd></div>}</dl>
                <ActionForm action={updateSubmissionAction} refreshOnSuccess className="space-y-2"><input type="hidden" name="id" value={r.id} />
                  <div className="grid grid-cols-2 gap-2"><div><label className={labelCls} htmlFor={`st-${r.id}`}>Status</label><select id={`st-${r.id}`} name="status" defaultValue={r.status} className={fieldCls}>{SUBMISSION_STATUSES.map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}</select></div>
                    <div><label className={labelCls} htmlFor={`as-${r.id}`}>Assigned to (email)</label><input id={`as-${r.id}`} name="assignee" type="email" defaultValue={r.assigneeEmail ?? ""} className={fieldCls} /></div></div>
                  <div><label className={labelCls} htmlFor={`nt-${r.id}`}>Internal notes</label><textarea id={`nt-${r.id}`} name="notes" rows={3} defaultValue={r.notes} maxLength={5000} className={`${fieldCls} h-auto py-2`} /></div>
                  <Submit variant="secondary">Save</Submit></ActionForm>
              </div></details></li>);
        })}</ul> : <p className="py-6 text-sm text-muted">No submissions.</p>}
        <div className="mt-3 flex items-center justify-between text-sm text-muted"><span>{total} total</span><span className="flex gap-3">{page > 1 && <Link className="text-royal" href={link(page - 1)}>← Previous</Link>}<span>Page {page} of {pages}</span>{page < pages && <Link className="text-royal" href={link(page + 1)}>Next →</Link>}</span></div>
      </Panel>
    </>
  );
}
