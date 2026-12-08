"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ImageIcon, Plus, Trash2, X } from "lucide-react";
import type { Field } from "@/lib/cms/sections";
import { fieldCls, labelCls } from "@/components/admin/ui";

type Media = { id: string; url: string; filename: string; kind: string; alt: string | null; width: number | null; height: number | null; thumb: string };

/** Media picker: loads one page at a time from the paginated API, searchable with a debounce. Never loads the whole library. */
export function MediaPicker({ onPick, onClose, kind = "image" }: { onPick: (m: Media) => void; onClose: () => void; kind?: "image" | "video" | "document" | "" }) {
  const [q, setQ] = useState(""), [page, setPage] = useState(1), [items, setItems] = useState<Media[]>([]), [total, setTotal] = useState(0), [busy, setBusy] = useState(false);
  const [uploadErr, setUploadErr] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const load = useCallback(async (query: string, p: number) => {
    setBusy(true);
    try { const r = await fetch(`/api/admin/cms/media?q=${encodeURIComponent(query)}&page=${p}&kind=${kind}`, { cache: "no-store" }); const j = await r.json(); setItems(j.items ?? []); setTotal(j.total ?? 0); } finally { setBusy(false); }
  }, [kind]);
  useEffect(() => { const t = setTimeout(() => void load(q, page), 0); return () => clearTimeout(t); }, [page, load]); // eslint-disable-line react-hooks/exhaustive-deps
  const onSearch = (v: string) => { setQ(v); clearTimeout(timer.current); timer.current = setTimeout(() => { setPage(1); void load(v, 1); }, 300); };
  async function upload(file: File) {
    setUploadErr(""); setBusy(true);
    const fd = new FormData(); fd.set("file", file);
    const r = await fetch("/api/admin/cms/media", { method: "POST", body: fd });
    const j = await r.json(); setBusy(false);
    if (!r.ok) { setUploadErr(j.error ?? "Upload failed."); return; }
    setPage(1); void load(q, 1);
  }
  return (
    <div role="dialog" aria-modal="true" aria-label="Choose media" className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="flex max-h-[85vh] w-full max-w-3xl flex-col rounded-[var(--radius-md)] bg-white p-4 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center gap-3">
          <input value={q} onChange={(e) => onSearch(e.target.value)} placeholder="Search media…" aria-label="Search media" className={fieldCls} />
          <label className="inline-flex h-9 shrink-0 cursor-pointer items-center rounded-full border border-line-strong px-4 text-sm hover:border-navy-900">Upload<input type="file" className="sr-only" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} /></label>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-2 hover:bg-slate-100"><X className="size-4" /></button>
        </div>
        {uploadErr && <p role="alert" className="mb-2 text-sm text-danger">{uploadErr}</p>}
        <div className="grid min-h-40 grid-cols-2 gap-3 overflow-y-auto sm:grid-cols-4" aria-busy={busy}>
          {items.map((m) => (
            <button key={m.id} type="button" onClick={() => onPick(m)} className="group overflow-hidden rounded-[10px] border border-line text-left hover:border-royal">
              {m.kind === "image" ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={m.thumb} alt={m.alt ?? ""} loading="lazy" className="aspect-square w-full object-cover" /> : <div className="flex aspect-square items-center justify-center bg-slate-50 text-xs text-muted">{m.kind}</div>}
              <span className="block truncate px-2 py-1 text-xs">{m.filename}</span>
            </button>
          ))}
          {!items.length && !busy && <p className="col-span-full py-8 text-center text-sm text-muted">No media found. Upload a file above.</p>}
        </div>
        <div className="mt-3 flex items-center justify-between text-xs text-muted">
          <span>{total} file{total === 1 ? "" : "s"}</span>
          <span className="flex gap-2"><button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded-full border border-line px-3 py-1 disabled:opacity-40">Previous</button><button type="button" disabled={page * 24 >= total} onClick={() => setPage(page + 1)} className="rounded-full border border-line px-3 py-1 disabled:opacity-40">Next</button></span>
        </div>
      </div>
    </div>
  );
}

export function ImageField({ value, onChange, label, id }: { value: string; onChange: (v: string, m?: Media) => void; label: string; id: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <label className={labelCls} htmlFor={id}>{label}</label>
      <div className="flex items-center gap-2">
        {value ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={value} alt="" className="size-12 rounded-[8px] border border-line object-cover" /> : <span className="flex size-12 items-center justify-center rounded-[8px] border border-dashed border-line-strong text-muted"><ImageIcon className="size-4" aria-hidden /></span>}
        <input id={id} value={value} onChange={(e) => onChange(e.target.value)} placeholder="/media/… or choose" className={fieldCls} />
        <button type="button" onClick={() => setOpen(true)} className="h-9 shrink-0 rounded-full border border-line-strong px-4 text-sm hover:border-navy-900">Choose</button>
        {value && <button type="button" onClick={() => onChange("")} aria-label="Remove image" className="rounded-full p-2 hover:bg-slate-100"><X className="size-4" /></button>}
      </div>
      {open && <MediaPicker onClose={() => setOpen(false)} onPick={(m) => { onChange(m.url, m); setOpen(false); }} />}
    </div>
  );
}

type Rec = Record<string, unknown>;

/** Renders the inputs for a list of field definitions. Used by sections, structured content and settings. */
export function FieldsEditor({ fields, value, onChange, idPrefix }: { fields: Field[]; value: Rec; onChange: (v: Rec) => void; idPrefix: string }) {
  const set = (k: string, v: unknown) => onChange({ ...value, [k]: v });
  return (
    <div className="space-y-3">
      {fields.map((f) => {
        const id = `${idPrefix}-${f.key}`, v = value[f.key];
        if (f.type === "image") return <ImageField key={f.key} id={id} label={f.label} value={String(v ?? "")} onChange={(x) => set(f.key, x)} />;
        if (f.type === "list") {
          const items = (Array.isArray(v) ? v : []) as Rec[];
          const move = (i: number, d: number) => { const n = [...items]; const j = i + d; if (j < 0 || j >= n.length) return; [n[i], n[j]] = [n[j], n[i]]; set(f.key, n); };
          return (
            <fieldset key={f.key} className="rounded-[10px] border border-line p-3">
              <legend className="px-1 text-xs font-medium text-muted">{f.label} ({items.length}{f.max ? `/${f.max}` : ""})</legend>
              <div className="space-y-3">
                {items.map((it, i) => (
                  <div key={i} className="rounded-[8px] bg-slate-50 p-3">
                    <div className="mb-2 flex justify-end gap-1">
                      <button type="button" aria-label="Move up" onClick={() => move(i, -1)} className="rounded p-1 hover:bg-white"><ArrowUp className="size-3.5" /></button>
                      <button type="button" aria-label="Move down" onClick={() => move(i, 1)} className="rounded p-1 hover:bg-white"><ArrowDown className="size-3.5" /></button>
                      <button type="button" aria-label="Remove" onClick={() => set(f.key, items.filter((_, j) => j !== i))} className="rounded p-1 text-danger hover:bg-white"><Trash2 className="size-3.5" /></button>
                    </div>
                    <FieldsEditor fields={f.fields ?? []} value={it} idPrefix={`${id}-${i}`} onChange={(nv) => set(f.key, items.map((x, j) => (j === i ? nv : x)))} />
                  </div>
                ))}
                {(!f.max || items.length < f.max) && <button type="button" onClick={() => set(f.key, [...items, {}])} className="inline-flex items-center gap-1 text-sm text-royal"><Plus className="size-3.5" />Add</button>}
              </div>
            </fieldset>
          );
        }
        return (
          <div key={f.key}>
            <label className={labelCls} htmlFor={id}>{f.label}</label>
            {f.type === "textarea" || f.type === "html" ? <textarea id={id} rows={f.type === "html" ? 8 : 3} value={String(v ?? "")} maxLength={f.max} onChange={(e) => set(f.key, e.target.value)} className={`${fieldCls} h-auto py-2 ${f.type === "html" ? "font-mono text-xs" : ""}`} />
              : f.type === "select" ? <select id={id} value={String(v ?? f.options?.[0] ?? "")} onChange={(e) => set(f.key, e.target.value)} className={fieldCls}>{f.options?.map((o) => <option key={o}>{o}</option>)}</select>
              : f.type === "number" ? <input id={id} type="number" min={0} max={1000} value={Number(v ?? 0)} onChange={(e) => set(f.key, Number(e.target.value))} className={fieldCls} />
              : <input id={id} type={f.type === "url" ? "text" : "text"} value={String(v ?? "")} maxLength={f.max} onChange={(e) => set(f.key, e.target.value)} className={fieldCls} />}
            {f.type === "html" && <p className="mt-1 text-xs text-muted">Basic HTML only: paragraphs, headings (h2–h4), lists, links, images, tables, quotes. Everything else is removed when saved.</p>}
            {f.help && <p className="mt-1 text-xs text-muted">{f.help}</p>}
          </div>
        );
      })}
    </div>
  );
}
