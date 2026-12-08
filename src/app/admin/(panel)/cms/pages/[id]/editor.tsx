"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Copy, Eye, EyeOff, GripVertical, Monitor, Plus, Smartphone, Trash2 } from "lucide-react";
import { FieldsEditor, ImageField } from "@/components/cms/fields-editor";
import { defOf, newSection, sectionDefs, sectionSummary, type Section } from "@/lib/cms/sections";
import { Badge, fieldCls, labelCls } from "@/components/admin/ui";
import { savePageAction, transitionAction, restoreRevisionAction, compareRevisionsAction } from "../../actions";

type Page = { id: string; title: string; slug: string; description: string; metaTitle: string; ogImage: string; visibility: string; parentId: string | null; status: string; version: number; publishedVersion: number | null; scheduledAt: string | null; reviewNote: string | null; sections: Section[] };
type Rev = { version: number; status: string; by: string | null; note: string | null; changes: { field: string; before: string; after: string }[]; at: string };
type Change = { field: string; before: string; after: string };

export function PageEditor({ page, revisions, parents, reusable, caps }: { page: Page; revisions: Rev[]; parents: { id: string; title: string; slug: string }[]; reusable: { id: string; title: string }[]; caps: { edit: boolean; publish: boolean } }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [f, setF] = useState({ title: page.title, slug: page.slug, description: page.description, metaTitle: page.metaTitle, ogImage: page.ogImage, visibility: page.visibility, parentId: page.parentId ?? "" });
  const [sections, setSections] = useState<Section[]>(page.sections);
  const [open, setOpen] = useState<string | null>(page.sections[0]?.id ?? null);
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const [dirty, setDirty] = useState(false);
  const [adding, setAdding] = useState(false);
  const [when, setWhen] = useState("");
  const [cmp, setCmp] = useState<{ a: number; b: number; changes: Change[] } | null>(null);
  const [view, setView] = useState<"desktop" | "mobile">("desktop");
  const drag = useRef<number | null>(null);
  const ro = !caps.edit || page.status === "ARCHIVED";
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => { setF((x) => ({ ...x, [k]: v })); setDirty(true); };
  const mut = (fn: (s: Section[]) => Section[]) => { setSections(fn); setDirty(true); };
  const move = (i: number, j: number) => mut((s) => { if (j < 0 || j >= s.length) return s; const n = [...s]; const [x] = n.splice(i, 1); n.splice(j, 0, x); return n; });
  const input = () => ({ ...f, parentId: f.parentId || null, sections });

  const run = (fn: () => Promise<{ ok?: string; error?: string } | null>, then?: () => void) => start(async () => { const r = await fn(); setMsg(r); if (r?.ok) { setDirty(false); then?.(); router.refresh(); } });
  const save = () => run(() => savePageAction(page.id, input(), page.version));
  const tr = (t: Parameters<typeof transitionAction>[1], opts?: Parameters<typeof transitionAction>[2]) => run(async () => {
    if (dirty && caps.edit && t !== "unpublish" && t !== "archive" && t !== "restore") { const s = await savePageAction(page.id, input(), page.version); if (s?.error) return s; }
    return transitionAction(page.id, t, opts);
  });
  const compare = (a: number, b: number) => start(async () => { const r = await compareRevisionsAction(page.id, a, b); if (r?.error) setMsg(r); else setCmp({ a, b, changes: (r?.data ?? []) as Change[] }); });
  const live = page.status === "PUBLISHED";

  return (
    <div className="pb-24">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h1 className="font-display text-2xl font-semibold">{page.title}</h1>
        <Badge tone={live ? "ok" : page.status === "SCHEDULED" ? "info" : page.status === "IN_REVIEW" ? "warn" : "muted"}>{page.status.replace("_", " ")}</Badge>
        <span className="text-sm text-muted">v{page.version}{page.publishedVersion ? ` · live v${page.publishedVersion}` : ""}{page.scheduledAt ? ` · goes live ${page.scheduledAt.slice(0, 16).replace("T", " ")} UTC` : ""}</span>
        {live && page.publishedVersion != null && page.version > page.publishedVersion && <Badge tone="warn">Unpublished changes</Badge>}
      </div>
      {page.reviewNote && page.status === "DRAFT" && page.reviewNote !== "submitted" && <p className="mb-3 rounded-[10px] bg-amber-50 p-3 text-sm">Reviewer note: {page.reviewNote}</p>}
      {msg?.error && <p role="alert" className="mb-3 rounded-[10px] bg-red-50 p-3 text-sm text-danger">{msg.error}</p>}
      {msg?.ok && <p role="status" className="mb-3 rounded-[10px] bg-green-50 p-3 text-sm text-green-800">{msg.ok}</p>}

      <div className="grid gap-5 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-3">
          <div className="flex items-center justify-between"><h2 className="font-medium">Sections ({sections.length})</h2>
            <div className="flex items-center gap-1 rounded-full border border-line p-0.5 text-xs" role="group" aria-label="Preview configuration"><button type="button" aria-pressed={view === "desktop"} onClick={() => setView("desktop")} className={`inline-flex items-center gap-1 rounded-full px-3 py-1 ${view === "desktop" ? "bg-navy-900 text-white" : ""}`}><Monitor className="size-3.5" />Desktop</button><button type="button" aria-pressed={view === "mobile"} onClick={() => setView("mobile")} className={`inline-flex items-center gap-1 rounded-full px-3 py-1 ${view === "mobile" ? "bg-navy-900 text-white" : ""}`}><Smartphone className="size-3.5" />Mobile</button></div></div>
          {!sections.length && <p className="rounded-[10px] border border-dashed border-line-strong p-6 text-center text-sm text-muted">No sections yet. Add the first one below.</p>}
          <ol className="space-y-2">
            {sections.map((s, i) => {
              const def = defOf(s.type), isOpen = open === s.id, hiddenHere = s.hidden || (view === "mobile" ? s.layout?.mobile === "hide" : s.layout?.desktop === "hide");
              return (
                <li key={s.id} draggable={!ro} onDragStart={() => { drag.current = i; }} onDragOver={(e) => e.preventDefault()} onDrop={() => { if (drag.current != null) move(drag.current, i); drag.current = null; }} className={`rounded-[10px] border bg-white ${isOpen ? "border-royal" : "border-line"} ${hiddenHere ? "opacity-60" : ""}`}>
                  <div className="flex items-center gap-2 p-2">
                    <GripVertical className="size-4 shrink-0 cursor-grab text-muted" aria-hidden />
                    <button type="button" onClick={() => setOpen(isOpen ? null : s.id)} aria-expanded={isOpen} className="min-w-0 flex-1 text-left"><span className="text-sm font-medium">{def?.label ?? s.type}</span> <span className="truncate text-xs text-muted">{sectionSummary(s)}</span>{hiddenHere && <span className="ml-2 text-xs text-amber-700">hidden on {s.hidden ? "all" : view}</span>}</button>
                    {!ro && <div className="flex shrink-0 gap-0.5">
                      <button type="button" aria-label="Move up" onClick={() => move(i, i - 1)} className="rounded p-1.5 hover:bg-slate-100"><ArrowUp className="size-4" /></button>
                      <button type="button" aria-label="Move down" onClick={() => move(i, i + 1)} className="rounded p-1.5 hover:bg-slate-100"><ArrowDown className="size-4" /></button>
                      <button type="button" aria-label={s.hidden ? "Show section" : "Hide section"} onClick={() => mut((a) => a.map((x) => (x.id === s.id ? { ...x, hidden: !x.hidden } : x)))} className="rounded p-1.5 hover:bg-slate-100">{s.hidden ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button>
                      <button type="button" aria-label="Duplicate section" onClick={() => mut((a) => { const n = [...a]; n.splice(i + 1, 0, { ...structuredClone(s), id: `s${Math.random().toString(36).slice(2, 10)}` }); return n; })} className="rounded p-1.5 hover:bg-slate-100"><Copy className="size-4" /></button>
                      <button type="button" aria-label="Delete section" onClick={() => { if (confirm(`Delete this ${def?.label ?? "section"}?`)) mut((a) => a.filter((x) => x.id !== s.id)); }} className="rounded p-1.5 text-danger hover:bg-red-50"><Trash2 className="size-4" /></button>
                    </div>}
                  </div>
                  {isOpen && (
                    <div className="space-y-4 border-t border-line p-3">
                      {def && <p className="text-xs text-muted">{def.description}</p>}
                      {s.type === "reusable" ? (
                        <div><label className={labelCls} htmlFor={`${s.id}-r`}>Reusable block</label><select id={`${s.id}-r`} disabled={ro} value={String(s.data.entryId ?? "")} onChange={(e) => mut((a) => a.map((x) => (x.id === s.id ? { ...x, data: { ...x.data, entryId: e.target.value } } : x)))} className={fieldCls}><option value="">Choose…</option>{reusable.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}</select>{!reusable.length && <p className="mt-1 text-xs text-muted">No published reusable blocks yet — create one under Reusable.</p>}</div>
                      ) : (
                        <fieldset disabled={ro} className="contents"><FieldsEditor idPrefix={s.id} fields={def?.fields ?? []} value={s.data} onChange={(d) => mut((a) => a.map((x) => (x.id === s.id ? { ...x, data: d } : x)))} /></fieldset>
                      )}
                      <fieldset disabled={ro} className="grid grid-cols-2 gap-3 rounded-[8px] bg-slate-50 p-3 sm:grid-cols-3"><legend className="px-1 text-xs font-medium text-muted">Layout</legend>
                        {([["width", "Width", ["normal", "narrow", "wide"]], ["align", "Text align", ["left", "center"]], ["bg", "Background", ["white", "soft", "dark"]], ["mobile", "On mobile", ["show", "hide"]], ["desktop", "On desktop", ["show", "hide"]]] as const).map(([k, label, opts]) => (
                          <div key={k}><label className={labelCls} htmlFor={`${s.id}-${k}`}>{label}</label><select id={`${s.id}-${k}`} value={String((s.layout as Record<string, unknown> | undefined)?.[k] ?? opts[0])} onChange={(e) => mut((a) => a.map((x) => (x.id === s.id ? { ...x, layout: { ...x.layout, [k]: e.target.value } } : x)))} className={fieldCls}>{opts.map((o) => <option key={o}>{o}</option>)}</select></div>
                        ))}
                        <label className="flex items-center gap-2 self-end text-sm"><input type="checkbox" checked={!!s.layout?.reverse} onChange={(e) => mut((a) => a.map((x) => (x.id === s.id ? { ...x, layout: { ...x.layout, reverse: e.target.checked } } : x)))} />Reverse (image side)</label>
                      </fieldset>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
          {!ro && (adding ? (
            <div className="rounded-[10px] border border-line p-3"><div className="mb-2 flex justify-between"><h3 className="text-sm font-medium">Add a section</h3><button type="button" className="text-sm text-muted" onClick={() => setAdding(false)}>Cancel</button></div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{sectionDefs.map((d) => <button key={d.type} type="button" onClick={() => { const n = newSection(d.type); mut((a) => [...a, n]); setOpen(n.id); setAdding(false); }} className="rounded-[8px] border border-line p-2 text-left hover:border-royal"><span className="block text-sm font-medium">{d.label}</span><span className="block text-xs text-muted">{d.description}</span></button>)}</div></div>
          ) : <button type="button" onClick={() => setAdding(true)} className="inline-flex items-center gap-1 rounded-full border border-line-strong px-4 py-2 text-sm hover:border-royal"><Plus className="size-4" />Add section</button>)}
        </div>

        <aside className="space-y-4">
          <section className="rounded-[10px] border border-line bg-white p-4"><h2 className="mb-3 font-medium">Page settings</h2>
            <fieldset disabled={ro} className="space-y-3">
              <div><label className={labelCls} htmlFor="f-t">Title</label><input id="f-t" value={f.title} maxLength={160} onChange={(e) => set("title", e.target.value)} className={fieldCls} /></div>
              <div><label className={labelCls} htmlFor="f-s">URL slug</label><input id="f-s" value={f.slug} onChange={(e) => set("slug", e.target.value)} className={fieldCls} />{f.slug !== page.slug && <p className="mt-1 text-xs text-amber-700">Changing the URL of a live page breaks existing links to it. Set up a redirect separately if needed.</p>}</div>
              <div><label className={labelCls} htmlFor="f-p">Parent page</label><select id="f-p" value={f.parentId} onChange={(e) => set("parentId", e.target.value)} className={fieldCls}><option value="">None</option>{parents.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select></div>
              <div><label className={labelCls} htmlFor="f-v">Visibility</label><select id="f-v" value={f.visibility} onChange={(e) => set("visibility", e.target.value)} className={fieldCls}><option value="PUBLIC">Public</option><option value="UNLISTED">Unlisted (noindex)</option></select></div>
              <div><label className={labelCls} htmlFor="f-d">Meta description</label><textarea id="f-d" rows={3} maxLength={320} value={f.description} onChange={(e) => set("description", e.target.value)} className={`${fieldCls} h-auto py-2`} /></div>
              <div><label className={labelCls} htmlFor="f-m">Meta title (optional)</label><input id="f-m" maxLength={120} value={f.metaTitle} onChange={(e) => set("metaTitle", e.target.value)} className={fieldCls} /></div>
              <ImageField id="f-o" label="Social share image" value={f.ogImage} onChange={(v) => set("ogImage", v)} />
            </fieldset>
            <p className="mt-3 text-xs text-muted">These are the page’s own approved SEO fields. Keyword research, optimisation and internal linking stay in the SEO Engine.</p>
          </section>

          <section className="rounded-[10px] border border-line bg-white p-4"><h2 className="mb-3 font-medium">Workflow</h2>
            <div className="flex flex-wrap gap-2 text-sm">
              <a className="rounded-full border border-line-strong px-4 py-1.5 hover:border-royal" href={`/cms-preview/${page.id}`} target="_blank" rel="noreferrer">Preview draft</a>
              {live && <a className="rounded-full border border-line-strong px-4 py-1.5 hover:border-royal" href={`/${page.slug}`} target="_blank" rel="noreferrer">View live</a>}
              {caps.edit && ["DRAFT"].includes(page.status) && !caps.publish && <button disabled={pending} onClick={() => tr("submit")} className="rounded-full bg-royal px-4 py-1.5 text-white">Submit for review</button>}
              {caps.edit && live && !caps.publish && dirty === false && page.publishedVersion != null && page.version > page.publishedVersion && <button disabled={pending} onClick={() => tr("submit")} className="rounded-full bg-royal px-4 py-1.5 text-white">Submit changes for review</button>}
              {caps.publish && !["ARCHIVED", "SCHEDULED"].includes(page.status) && <button disabled={pending} onClick={() => tr("publish")} className="rounded-full bg-royal px-4 py-1.5 text-white">{live ? "Publish changes" : "Publish now"}</button>}
              {caps.publish && page.status === "IN_REVIEW" && <button disabled={pending} onClick={() => { const n = prompt("What should change?") ?? ""; if (n) tr("reject", { note: n }); }} className="rounded-full border border-line-strong px-4 py-1.5">Request changes</button>}
              {caps.publish && (live || page.status === "SCHEDULED") && <button disabled={pending} onClick={() => tr("unpublish")} className="rounded-full border border-line-strong px-4 py-1.5">Unpublish</button>}
              {caps.publish && page.status !== "ARCHIVED" && <button disabled={pending} onClick={() => { if (confirm("Archive this page? It will be taken offline.")) tr("archive"); }} className="rounded-full border border-line-strong px-4 py-1.5">Archive</button>}
              {caps.publish && page.status === "ARCHIVED" && <button disabled={pending} onClick={() => tr("restore")} className="rounded-full bg-royal px-4 py-1.5 text-white">Restore to draft</button>}
              {!caps.publish && caps.edit && <p className="w-full text-xs text-muted">Your role can edit and submit for review; a Content Manager publishes.</p>}
            </div>
            {caps.publish && ["DRAFT", "IN_REVIEW"].includes(page.status) && (
              <div className="mt-3 flex items-end gap-2"><div className="flex-1"><label className={labelCls} htmlFor="sch">Schedule (your local time)</label><input id="sch" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} className={fieldCls} /></div><button disabled={pending || !when} onClick={() => tr("schedule", { scheduledAt: new Date(when).toISOString() })} className="h-9 rounded-full border border-line-strong px-4 text-sm disabled:opacity-50">Schedule</button></div>
            )}
          </section>

          <section className="rounded-[10px] border border-line bg-white p-4"><h2 className="mb-3 font-medium">Version history</h2>
            <ol className="max-h-80 space-y-2 overflow-y-auto text-sm">
              {revisions.map((r, i) => (
                <li key={r.version} className="rounded-[8px] bg-slate-50 p-2"><div className="flex items-center justify-between gap-2"><span className="font-medium">v{r.version}{r.version === page.publishedVersion ? " · live" : ""}</span><span className="text-xs text-muted">{r.at.slice(0, 16).replace("T", " ")}</span></div>
                  <p className="text-xs text-muted">{r.by} · {r.note ?? r.status}</p>
                  <p className="text-xs">{r.changes.slice(0, 3).map((c) => c.field).join(", ")}{r.changes.length > 3 ? ` +${r.changes.length - 3}` : ""}</p>
                  <div className="mt-1 flex gap-3 text-xs">
                    {revisions[i + 1] && <button type="button" className="text-royal underline" onClick={() => compare(revisions[i + 1].version, r.version)}>What changed</button>}
                    {r.version !== page.version && <button type="button" className="text-royal underline" onClick={() => compare(r.version, page.version)}>Compare to current</button>}
                    {caps.edit && r.version !== page.version && page.status !== "ARCHIVED" && <button type="button" className="text-royal underline" onClick={() => { if (confirm(`Restore v${r.version} as a new draft version? Published content stays live until you publish.`)) run(() => restoreRevisionAction(page.id, r.version)); }}>Restore</button>}
                  </div></li>
              ))}
            </ol>
          </section>
        </aside>
      </div>

      {cmp && (
        <div role="dialog" aria-modal="true" aria-label="Compare versions" className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 p-4" onClick={() => setCmp(null)}>
          <div className="max-h-[80vh] w-full max-w-2xl overflow-y-auto rounded-[var(--radius-md)] bg-white p-5" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex justify-between"><h2 className="font-medium">v{cmp.a} → v{cmp.b}</h2><button className="text-sm text-muted" onClick={() => setCmp(null)}>Close</button></div>
            {cmp.changes.length ? <ul className="space-y-3 text-sm">{cmp.changes.map((c, i) => <li key={i}><p className="font-medium">{c.field}</p><p className="rounded bg-red-50 p-2 text-red-900 line-through decoration-red-300">{c.before || "—"}</p><p className="mt-1 rounded bg-green-50 p-2 text-green-900">{c.after || "—"}</p></li>)}</ul> : <p className="text-sm text-muted">No differences.</p>}
          </div>
        </div>
      )}

      {caps.edit && !ro && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 px-4 py-3 backdrop-blur lg:left-60"><div className="flex items-center gap-3"><button onClick={save} disabled={pending || !dirty} className="rounded-full bg-navy-900 px-5 py-2 text-sm text-white disabled:opacity-50">{pending ? "Saving…" : "Save draft"}</button><span className="text-sm text-muted" aria-live="polite">{dirty ? "Unsaved changes" : "All changes saved"}</span></div></div>
      )}
    </div>
  );
}
