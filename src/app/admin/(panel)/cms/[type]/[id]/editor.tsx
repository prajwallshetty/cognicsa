"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { FieldsEditor } from "@/components/cms/fields-editor";
import { defOf, newSection, sectionDefs, type Section } from "@/lib/cms/sections";
import type { EntryTypeDef } from "@/lib/cms/entry-types";
import { Badge, fieldCls, labelCls } from "@/components/admin/ui";
import { saveEntryAction, entryStatusAction, deleteEntryAction } from "../../actions";

type Entry = { id: string; title: string; slug: string; status: string; sortOrder: number; version: number; data: Record<string, unknown> };

export function EntryEditor({ def, entry, usage, caps, liveUrl }: { def: EntryTypeDef; entry: Entry | null; usage: { type: string; id: string; label: string; path?: string }[]; caps: { edit: boolean; publish: boolean }; liveUrl?: string }) {
  const router = useRouter(), [pending, start] = useTransition();
  const [title, setTitle] = useState(entry?.title ?? ""), [slug, setSlug] = useState(entry?.slug ?? ""), [order, setOrder] = useState(entry?.sortOrder ?? 0);
  const [data, setData] = useState<Record<string, unknown>>(entry?.data ?? {});
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const sections = (Array.isArray(data.sections) ? data.sections : []) as Section[];
  const setSections = (fn: (s: Section[]) => Section[]) => setData((d) => ({ ...d, sections: fn((Array.isArray(d.sections) ? d.sections : []) as Section[]) }));
  const ro = !caps.edit;
  // Unsaved-changes guard: compare with what was last loaded from the server.
  const current = JSON.stringify({ title, slug, order, data });
  const [saved, setSaved] = useState(() => JSON.stringify({ title: entry?.title ?? "", slug: entry?.slug ?? "", order: entry?.sortOrder ?? 0, data: entry?.data ?? {} }));
  const dirty = caps.edit && current !== saved;
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const run = (fn: () => Promise<{ ok?: string; error?: string; data?: unknown } | null>, then?: (d: unknown) => void) => start(async () => { const r = await fn(); setMsg(r); if (r?.ok) { then?.(r.data); router.refresh(); } });
  const save = () => run(() => saveEntryAction(def.type, entry?.id ?? null, { title, slug, sortOrder: order, data }), (d) => { setSaved(current); const id = (d as { id?: string } | undefined)?.id; if (id && !entry) router.push(`/admin/cms/${def.type}/${id}`); });
  const status = (to: "PUBLISHED" | "DRAFT" | "ARCHIVED") => run(() => entryStatusAction(entry!.id, to, def.type));
  return (
    <div className="max-w-3xl space-y-4">
      {msg?.error && <p role="alert" className="rounded-[10px] bg-red-50 p-3 text-sm text-danger">{msg.error}</p>}
      {msg?.ok && <p role="status" className="rounded-[10px] bg-green-50 p-3 text-sm text-green-800">{msg.ok}</p>}
      {entry && <p className="text-sm text-muted"><Badge tone={entry.status === "PUBLISHED" ? "ok" : "muted"}>{entry.status}</Badge> · v{entry.version}{entry.status === "PUBLISHED" ? " · edits to published content go live as soon as you save (every change is versioned)" : ""}{liveUrl && <> · <a className="text-royal hover:underline" href={liveUrl} target="_blank" rel="noreferrer">{entry.status === "PUBLISHED" ? "View live page ↗" : "View the page as it is now ↗"}</a></>}</p>}
      {dirty && <p role="status" className="text-sm text-[#9a6200]">You have unsaved changes.</p>}
      <fieldset disabled={ro} className="space-y-4 rounded-[10px] border border-line bg-white p-4">
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_6rem]">
          <div><label className={labelCls} htmlFor="e-t">{def.titleLabel}</label><input id="e-t" value={title} maxLength={160} onChange={(e) => setTitle(e.target.value)} className={fieldCls} /></div>
          <div><label className={labelCls} htmlFor="e-s">Slug</label><input id="e-s" value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="from title" className={fieldCls} /></div>
          <div><label className={labelCls} htmlFor="e-o">Order</label><input id="e-o" type="number" min={0} max={9999} value={order} onChange={(e) => setOrder(Number(e.target.value))} className={fieldCls} /></div>
        </div>
        {def.type === "reusable" ? (
          <div className="space-y-3"><h3 className="text-sm font-medium">Sections</h3>
            {sections.map((s, i) => (
              <div key={s.id} className="rounded-[8px] border border-line p-3"><div className="mb-2 flex items-center justify-between"><span className="text-sm font-medium">{defOf(s.type)?.label ?? s.type}</span><span className="flex"><button type="button" aria-label="Move up" onClick={() => setSections((a) => { const n = [...a]; if (i > 0) [n[i - 1], n[i]] = [n[i], n[i - 1]]; return n; })} className="rounded p-1.5 hover:bg-slate-100"><ArrowUp className="size-4" /></button><button type="button" aria-label="Move down" onClick={() => setSections((a) => { const n = [...a]; if (i < n.length - 1) [n[i + 1], n[i]] = [n[i], n[i + 1]]; return n; })} className="rounded p-1.5 hover:bg-slate-100"><ArrowDown className="size-4" /></button><button type="button" aria-label="Delete section" onClick={() => setSections((a) => a.filter((x) => x.id !== s.id))} className="rounded p-1.5 text-danger hover:bg-red-50"><Trash2 className="size-4" /></button></span></div>
                <FieldsEditor idPrefix={s.id} fields={defOf(s.type)?.fields ?? []} value={s.data} onChange={(d) => setSections((a) => a.map((x) => (x.id === s.id ? { ...x, data: d } : x)))} /></div>))}
            <div className="flex flex-wrap gap-2">{sectionDefs.filter((d) => d.type !== "reusable" && d.type !== "hero").map((d) => <button key={d.type} type="button" onClick={() => setSections((a) => [...a, newSection(d.type)])} className="inline-flex items-center gap-1 rounded-full border border-line-strong px-3 py-1 text-xs hover:border-royal"><Plus className="size-3" />{d.label}</button>)}</div>
            <div className="rounded-[8px] bg-slate-50 p-3 text-sm"><p className="font-medium">Used on</p>{usage.length ? <ul className="list-disc pl-5">{usage.map((u) => <li key={u.id}>{u.label}</li>)}</ul> : <p className="text-muted">Not used by any page yet. Changing a block updates every page that uses it, so check this list first.</p>}</div>
          </div>
        ) : <FieldsEditor idPrefix="e" fields={def.fields} value={data} onChange={setData} />}
      </fieldset>
      {def.needsApproval && <p className="text-xs text-muted">Publishing requires “{def.needsApproval.label}” to be set to yes — the CMS never publishes people, clients or testimonials without that confirmation.</p>}
      {def.type === "programme" && <p className="text-xs text-muted">Empty fields keep the website&apos;s built-in text. Placement guarantees and unverified certification claims are blocked on publish; lab equipment shows as available only when its availability is set to Available.</p>}
      {def.type === "course" && <p className="text-xs text-muted">Placement guarantees and unverified approval, recognition or certification claims are blocked on publish.</p>}
      <div className="flex flex-wrap gap-2">
        {caps.edit && <button disabled={pending} onClick={save} className="rounded-full bg-navy-900 px-5 py-2 text-sm text-white disabled:opacity-50">{pending ? "Saving…" : "Save"}</button>}
        {entry && caps.publish && entry.status !== "PUBLISHED" && <button disabled={pending} onClick={() => status("PUBLISHED")} className="rounded-full bg-royal px-4 py-2 text-sm text-white">Publish</button>}
        {entry && caps.publish && entry.status === "PUBLISHED" && <button disabled={pending} onClick={() => status("DRAFT")} className="rounded-full border border-line-strong px-4 py-2 text-sm">Unpublish</button>}
        {entry && caps.publish && entry.status !== "ARCHIVED" && <button disabled={pending} onClick={() => status("ARCHIVED")} className="rounded-full border border-line-strong px-4 py-2 text-sm">Archive</button>}
        {entry && caps.publish && entry.status !== "PUBLISHED" && <button disabled={pending} onClick={() => { if (confirm("Delete permanently?")) run(() => deleteEntryAction(entry.id, def.type), () => router.push(`/admin/cms/${def.type}`)); }} className="rounded-full px-4 py-2 text-sm text-danger">Delete</button>}
      </div>
    </div>
  );
}
