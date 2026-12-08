import { requirePage } from "@/lib/auth/session";
import { pageTree } from "@/lib/cms/pages";
import { PageTitle, Panel, fieldCls, labelCls } from "@/components/admin/ui";
import { ActionForm, Submit } from "@/components/admin/forms";
import { createPageAction } from "../../actions";

export default async function NewPage() {
  await requirePage("cms.edit");
  const tree = await pageTree();
  return (
    <>
      <PageTitle title="New page" description="Create the page, then build it with sections. Nothing is public until you publish." />
      <Panel><ActionForm action={createPageAction} className="grid max-w-2xl gap-4">
        <div><label className={labelCls} htmlFor="t">Title</label><input id="t" name="title" required maxLength={160} className={fieldCls} /></div>
        <div><label className={labelCls} htmlFor="s">URL slug</label><input id="s" name="slug" placeholder="e.g. ai-training or services/automation (blank = from title)" className={fieldCls} /><p className="mt-1 text-xs text-muted">Existing routes (about, academy, blog, contact…) are reserved and cannot be used.</p></div>
        <div><label className={labelCls} htmlFor="d">Meta description (optional)</label><textarea id="d" name="description" rows={2} maxLength={320} className={fieldCls + " h-auto py-2"} /></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className={labelCls} htmlFor="p">Parent page</label><select id="p" name="parentId" className={fieldCls}><option value="">None (top level)</option>{tree.map((p) => <option key={p.id} value={p.id}>{p.title} (/{p.slug})</option>)}</select></div>
          <div><label className={labelCls} htmlFor="v">Visibility</label><select id="v" name="visibility" className={fieldCls}><option value="PUBLIC">Public</option><option value="UNLISTED">Unlisted (reachable by link, noindex)</option></select></div>
        </div>
        <div><Submit>Create page</Submit></div>
      </ActionForm></Panel>
    </>
  );
}
