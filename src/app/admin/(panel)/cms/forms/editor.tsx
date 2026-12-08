"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { fieldCls, labelCls } from "@/components/admin/ui";
import { FIELD_TYPES, FORM_KINDS, type FormField } from "@/lib/cms/form-rules";
import { saveFormAction } from "../actions";

export function FormEditor({ form, canEdit }: { form: { id: string | null; name: string; slug: string; kind: string; status: string; successMessage: string; consentText: string; notifyEmail: string; fields: FormField[] }; canEdit: boolean }) {
  const router = useRouter(), [pending, start] = useTransition();
  const [f, setF] = useState({ name: form.name, slug: form.slug, kind: form.kind, status: form.status, successMessage: form.successMessage, consentText: form.consentText, notifyEmail: form.notifyEmail });
  const [fields, setFields] = useState<FormField[]>(form.fields);
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const setField = (i: number, v: Partial<FormField>) => setFields((a) => a.map((x, j) => (j === i ? { ...x, ...v } : x)));
  const move = (i: number, d: number) => setFields((a) => { const n = [...a], j = i + d; if (j < 0 || j >= n.length) return a; [n[i], n[j]] = [n[j], n[i]]; return n; });
  const save = () => start(async () => { const r = await saveFormAction(form.id, { ...f, fields }); setMsg(r); if (r?.ok) { const id = (r.data as { id?: string } | undefined)?.id; if (id && !form.id) router.push(`/admin/cms/forms?id=${id}`); else router.refresh(); } });
  const dis = !canEdit;
  return (
    <div className="space-y-4">
      {msg?.error && <p role="alert" className="rounded-[10px] bg-red-50 p-3 text-sm text-danger">{msg.error}</p>}
      {msg?.ok && <p role="status" className="rounded-[10px] bg-green-50 p-3 text-sm text-green-800">{msg.ok}</p>}
      <fieldset disabled={dis} className="grid gap-3 sm:grid-cols-2">
        <div><label className={labelCls} htmlFor="fn">Form name</label><input id="fn" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className={fieldCls} /></div>
        <div><label className={labelCls} htmlFor="fs">Slug (used by the Contact section)</label><input id="fs" value={f.slug} onChange={(e) => setF({ ...f, slug: e.target.value })} className={fieldCls} /></div>
        <div><label className={labelCls} htmlFor="fk">Type</label><select id="fk" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })} className={fieldCls}>{FORM_KINDS.map((k) => <option key={k}>{k}</option>)}</select></div>
        <div><label className={labelCls} htmlFor="fst">Status</label><select id="fst" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} className={fieldCls}><option value="DRAFT">Draft (not accepting submissions)</option><option value="PUBLISHED">Published</option></select></div>
        <div><label className={labelCls} htmlFor="fe">Notify by email (optional)</label><input id="fe" type="email" value={f.notifyEmail} onChange={(e) => setF({ ...f, notifyEmail: e.target.value })} className={fieldCls} /><p className="mt-1 text-xs text-muted">Sent through the site’s existing email service when it is configured.</p></div>
        <div><label className={labelCls} htmlFor="fm">Thank-you message</label><input id="fm" value={f.successMessage} onChange={(e) => setF({ ...f, successMessage: e.target.value })} className={fieldCls} /></div>
        <div className="sm:col-span-2"><label className={labelCls} htmlFor="fc">Consent text (shown on “Consent” fields)</label><input id="fc" value={f.consentText} onChange={(e) => setF({ ...f, consentText: e.target.value })} className={fieldCls} /></div>
      </fieldset>
      <fieldset disabled={dis} className="space-y-2"><legend className="mb-1 text-sm font-medium">Fields</legend>
        {fields.map((x, i) => (
          <div key={i} className="grid gap-2 rounded-[8px] border border-line p-2 sm:grid-cols-[1fr_8rem_1fr_auto_auto] sm:items-end">
            <div><label className={labelCls}>Label</label><input aria-label="Field label" value={x.label} onChange={(e) => setField(i, { label: e.target.value, key: x.key || e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 40) })} className={fieldCls} /></div>
            <div><label className={labelCls}>Type</label><select aria-label="Field type" value={x.type} onChange={(e) => setField(i, { type: e.target.value as FormField["type"] })} className={fieldCls}>{FIELD_TYPES.map((t) => <option key={t}>{t}</option>)}</select></div>
            <div><label className={labelCls}>{["select", "radio"].includes(x.type) ? "Options (comma separated)" : "Placeholder"}</label>{["select", "radio"].includes(x.type) ? <input aria-label="Options" value={(x.options ?? []).join(", ")} onChange={(e) => setField(i, { options: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) })} className={fieldCls} /> : <input aria-label="Placeholder" value={x.placeholder ?? ""} onChange={(e) => setField(i, { placeholder: e.target.value })} className={fieldCls} />}</div>
            <label className="flex items-center gap-1 pb-2 text-xs"><input type="checkbox" checked={!!x.required} onChange={(e) => setField(i, { required: e.target.checked })} />Required</label>
            <div className="flex"><button type="button" aria-label="Move up" onClick={() => move(i, -1)} className="rounded p-1.5 hover:bg-slate-100"><ArrowUp className="size-4" /></button><button type="button" aria-label="Move down" onClick={() => move(i, 1)} className="rounded p-1.5 hover:bg-slate-100"><ArrowDown className="size-4" /></button><button type="button" aria-label="Remove field" onClick={() => setFields((a) => a.filter((_, j) => j !== i))} className="rounded p-1.5 text-danger hover:bg-red-50"><Trash2 className="size-4" /></button></div>
          </div>))}
        <button type="button" onClick={() => setFields((a) => [...a, { key: "", label: "", type: "text" }])} className="inline-flex items-center gap-1 text-sm text-royal"><Plus className="size-4" />Add field</button>
      </fieldset>
      <p className="text-xs text-muted">Every form includes a hidden spam trap, per-IP rate limiting, server-side validation and duplicate detection. Submissions contain personal data: only roles with submission access can read them.</p>
      {canEdit && <button disabled={pending} onClick={save} className="rounded-full bg-navy-900 px-5 py-2 text-sm text-white disabled:opacity-50">{pending ? "Saving…" : "Save form"}</button>}
    </div>
  );
}
