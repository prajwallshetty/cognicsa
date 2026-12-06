import { requirePage } from "@/lib/auth/session";
import { db } from "@/lib/prisma";
import { can, type Role } from "@/lib/auth/permissions";
import { analysePage } from "@/lib/seo/optimizer";
import { ActionForm, Submit } from "@/components/admin/forms";
import { Badge, PageTitle, Panel, Table, fieldCls, labelCls, td, th } from "@/components/admin/ui";
import { ProposalList } from "../proposals";
import { revertOverride } from "../proposal-actions";
import { saveProposal } from "./actions";

export default async function OptimizerPage({ searchParams }: PageProps<"/admin/seo/optimizer">) {
  const user = await requirePage("seo.optimizer");
  const canEdit = can(user.role as Role, "seo.optimizer");
  const sp = await searchParams;
  const url = typeof sp.url === "string" ? sp.url : "";
  let result: Awaited<ReturnType<typeof analysePage>> | null = null, error: string | null = null;
  if (url) { try { result = await analysePage(url); } catch (e) { error = e instanceof Error ? e.message : String(e); } }
  const overrides = await db().pageOverride.findMany({ orderBy: { updatedAt: "desc" }, take: 50 });
  return (
    <>
      <PageTitle title="Page optimizer" description="Paste a page URL from the website. The page is fetched live, scored on-page, and the AI proposes improvements. Nothing changes until you approve it." />
      <Panel>
        <form className="flex flex-wrap items-end gap-3" method="get">
          <div className="min-w-72 flex-1"><label className={labelCls} htmlFor="url">Page URL or path</label><input id="url" name="url" defaultValue={url} placeholder="https://cognicsa.com/academy/courses/python-programming" className={fieldCls} /></div>
          <button className="inline-flex h-9 items-center rounded-full bg-navy-900 px-4 text-sm font-medium text-white hover:bg-cobalt">Analyse</button>
        </form>
        {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
      </Panel>

      {result && (
        <div className="mt-4 space-y-4">
          <Panel title="On-page findings" description={result.url}>
            {result.issues.length ? <ul className="list-disc space-y-1 pl-5 text-sm">{result.issues.map((i) => <li key={i}>{i}</li>)}</ul> : <p className="text-sm text-success">No on-page problems found.</p>}
            <p className="mt-3 text-xs text-muted">{result.current.words} words · {result.current.h1.length} H1 · {result.current.internalLinks} internal links · schema: {result.current.schemaTypes.join(", ") || "none"}</p>
          </Panel>
          <Panel title="Edit and approve" description="Pre-filled with the AI proposal. Edit freely; saving creates a proposal you approve below.">
            {result.aiError && <p role="alert" className="mb-3 text-sm text-danger">AI suggestions unavailable: {result.aiError}</p>}
            {canEdit && (
              <ActionForm action={saveProposal} className="space-y-3">
                <input type="hidden" name="path" value={result.path} />
                <input type="hidden" name="current_title" value={result.current.title} /><input type="hidden" name="current_description" value={result.current.description} />
                <div><label className={labelCls} htmlFor="p-title">Title (current: {result.current.title || "none"})</label><input id="p-title" name="title" defaultValue={result.ai?.title ?? result.current.title} className={fieldCls} /></div>
                <div><label className={labelCls} htmlFor="p-desc">Meta description (current: {result.current.description || "none"})</label><textarea id="p-desc" name="description" rows={3} defaultValue={result.ai?.description ?? result.current.description} className={`${fieldCls} h-auto py-2`} /></div>
                <Submit>Save as proposal</Submit>
              </ActionForm>
            )}
          </Panel>
          {result.ai && (
            <Panel title="Further recommendations" description="Advisory — these need manual changes in the page content.">
              <div className="grid gap-4 text-sm md:grid-cols-2">
                <div><h3 className="font-semibold">Target keywords</h3><p className="mt-1 flex flex-wrap gap-1">{result.ai.targetKeywords.map((k) => <Badge key={k} tone="info">{k}</Badge>)}</p>
                  <h3 className="mt-4 font-semibold">Headings</h3><ul className="mt-1 list-disc pl-5 text-muted">{result.ai.headings.map((h, i) => <li key={i}>{h}</li>)}</ul>
                  <h3 className="mt-4 font-semibold">Content</h3><ul className="mt-1 list-disc pl-5 text-muted">{result.ai.content.map((h, i) => <li key={i}>{h}</li>)}</ul></div>
                <div><h3 className="font-semibold">Internal links</h3><ul className="mt-1 list-disc pl-5 text-muted">{result.ai.internalLinks.map((l, i) => <li key={i}>“{l.anchor}” → {l.to} — {l.reason}</li>)}</ul>
                  <h3 className="mt-4 font-semibold">Images</h3><ul className="mt-1 list-disc pl-5 text-muted">{result.ai.images.map((h, i) => <li key={i}>{h}</li>)}</ul>
                  <h3 className="mt-4 font-semibold">Structured data</h3><ul className="mt-1 list-disc pl-5 text-muted">{result.ai.structuredData.map((h, i) => <li key={i}>{h}</li>)}</ul></div>
              </div>
            </Panel>
          )}
        </div>
      )}

      <Panel title="Pending proposals" className="mt-4"><ProposalList origin="OPTIMIZER" canEdit={canEdit} /></Panel>
      <Panel title="Live overrides" description="Titles and descriptions currently applied on top of the built-in page metadata." className="mt-4">
        {overrides.length ? <Table><thead><tr><th className={th}>Page</th><th className={th}>Title</th><th className={th}>Description</th><th className={th} /></tr></thead><tbody className="divide-y divide-line">{overrides.map((o) => <tr key={o.path}><td className={td}>{o.path}</td><td className={td}>{o.title ?? "—"}</td><td className={td}>{o.description ?? "—"}</td><td className={td}>{canEdit && <ActionForm action={revertOverride}><input type="hidden" name="path" value={o.path} /><Submit variant="secondary">Revert</Submit></ActionForm>}</td></tr>)}</tbody></Table> : <p className="text-sm text-muted">No overrides applied.</p>}
      </Panel>
    </>
  );
}
