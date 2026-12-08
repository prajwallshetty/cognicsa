import Link from "next/link";
import { requirePage } from "@/lib/auth/session";
import { can, type Role } from "@/lib/auth/permissions";
import { db } from "@/lib/prisma";
import type { FormField } from "@/lib/cms/form-rules";
import { PageTitle, Panel, Badge } from "@/components/admin/ui";
import { FormEditor } from "./editor";

export default async function FormsPage({ searchParams }: PageProps<"/admin/cms/forms">) {
  const u = await requirePage("cms.view");
  const id = String((await searchParams).id ?? "");
  const [forms, sel] = await Promise.all([
    db().cmsForm.findMany({ orderBy: { name: "asc" }, take: 100, select: { id: true, name: true, slug: true, status: true, _count: { select: { submissions: true } } } }),
    id && id !== "new" ? db().cmsForm.findUnique({ where: { id } }) : null,
  ]);
  const canEdit = can(u.role as Role, "cms.forms");
  const blank = { id: null, name: "", slug: "", kind: "contact", status: "DRAFT", successMessage: "Thank you — we will get back to you shortly.", consentText: "I agree to be contacted about my enquiry.", notifyEmail: "", fields: [{ key: "name", label: "Name", type: "text" as const, required: true }, { key: "email", label: "Email", type: "email" as const, required: true }, { key: "message", label: "Message", type: "textarea" as const, required: true }] as FormField[] };
  return (
    <>
      <PageTitle title="Forms" description="Build forms and place them with the Contact section of a page. Submissions land in the Submissions inbox." />
      <div className="grid gap-4 lg:grid-cols-[16rem_1fr]">
        <Panel title="Forms"><ul className="space-y-1 text-sm">{forms.map((f) => <li key={f.id}><Link href={`/admin/cms/forms?id=${f.id}`} className={`flex items-center justify-between rounded-[8px] px-2 py-1.5 ${f.id === id ? "bg-royal-soft text-royal" : "hover:bg-slate-50"}`}><span>{f.name}<span className="block text-xs text-muted">{f._count.submissions} submissions</span></span><Badge tone={f.status === "PUBLISHED" ? "ok" : "muted"}>{f.status === "PUBLISHED" ? "Live" : "Draft"}</Badge></Link></li>)}</ul>{!forms.length && <p className="text-sm text-muted">No forms yet.</p>}{canEdit && <Link href="/admin/cms/forms?id=new" className="mt-3 inline-block text-sm text-royal">+ New form</Link>}</Panel>
        <Panel title={sel ? sel.name : id === "new" ? "New form" : "Choose a form"}>
          {sel ? <FormEditor key={sel.id} canEdit={canEdit} form={{ id: sel.id, name: sel.name, slug: sel.slug, kind: sel.kind, status: sel.status, successMessage: sel.successMessage, consentText: sel.consentText ?? "", notifyEmail: sel.notifyEmail ?? "", fields: sel.fields as unknown as FormField[] }} /> : id === "new" ? <FormEditor key="new" canEdit={canEdit} form={blank} /> : <p className="text-sm text-muted">Select a form or create one.</p>}
        </Panel>
      </div>
    </>
  );
}
