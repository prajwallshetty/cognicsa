"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import { fieldCls, labelCls } from "@/components/admin/ui";
import { saveMenuAction, menuActiveAction, deleteMenuAction } from "../actions";
import type { MenuNode } from "@/lib/cms/menus";

type Path = number[];
const LOCS = [["header", "Header"], ["footer", "Footer"], ["mobile", "Mobile menu"], ["secondary", "Secondary"]];

function update(nodes: MenuNode[], path: Path, fn: (list: MenuNode[], i: number) => MenuNode[] | void): MenuNode[] {
  const copy = structuredClone(nodes);
  let list = copy;
  for (const i of path.slice(0, -1)) list = list[i].children ??= [];
  const r = fn(list, path[path.length - 1]);
  return r ?? copy;
}

export function MenuEditor({ menu, pages, canEdit, canPublish }: { menu: { id: string | null; name: string; location: string; active: boolean; items: MenuNode[] }; pages: { id: string; title: string; slug: string }[]; canEdit: boolean; canPublish: boolean }) {
  const router = useRouter(), [pending, start] = useTransition();
  const [name, setName] = useState(menu.name), [location, setLocation] = useState(menu.location), [items, setItems] = useState<MenuNode[]>(menu.items);
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const [dirty, setDirty] = useState(false);
  const mut = (fn: (n: MenuNode[]) => MenuNode[]) => { setItems(fn); setDirty(true); };
  const run = (fn: () => Promise<{ ok?: string; error?: string; data?: unknown } | null>, after?: (d: unknown) => void) => start(async () => { const r = await fn(); setMsg(r); if (r?.ok) { setDirty(false); after?.(r.data); router.refresh(); } });

  const move = (p: Path, d: number) => mut((n) => update(n, p, (list, i) => { const j = i + d; if (j < 0 || j >= list.length) return; [list[i], list[j]] = [list[j], list[i]]; }));
  const indent = (p: Path) => mut((n) => update(n, p, (list, i) => { if (i === 0) return; const [x] = list.splice(i, 1); (list[i - 1].children ??= []).push(x); }));
  const outdent = (p: Path) => mut((n) => { if (p.length < 2) return n; const copy = structuredClone(n); let list = copy; for (const i of p.slice(0, -2)) list = list[i].children!; const parent = list[p[p.length - 2]]; const [x] = parent.children!.splice(p[p.length - 1], 1); list.splice(p[p.length - 2] + 1, 0, x); return copy; });
  const patch = (p: Path, v: Partial<MenuNode>) => mut((n) => update(n, p, (list, i) => { list[i] = { ...list[i], ...v }; }));
  const remove = (p: Path) => mut((n) => update(n, p, (list, i) => { list.splice(i, 1); }));

  const Row = ({ node, path }: { node: MenuNode; path: Path }) => (
    <li className="rounded-[8px] border border-line bg-white p-2">
      <div className="grid gap-2 sm:grid-cols-[1fr_9rem_1fr_auto] sm:items-end">
        <div><label className={labelCls}>Label</label><input value={node.label} maxLength={60} disabled={!canEdit} onChange={(e) => patch(path, { label: e.target.value })} className={fieldCls} aria-label="Menu item label" /></div>
        <div><label className={labelCls}>Links to</label><select value={node.kind} disabled={!canEdit} onChange={(e) => patch(path, { kind: e.target.value as MenuNode["kind"] })} className={fieldCls} aria-label="Link type"><option value="page">CMS page</option><option value="custom">Site path</option><option value="external">External URL</option></select></div>
        <div><label className={labelCls}>{node.kind === "page" ? "Page" : "URL"}</label>{node.kind === "page"
          ? <select value={node.pageId ?? ""} disabled={!canEdit} onChange={(e) => patch(path, { pageId: e.target.value })} className={fieldCls} aria-label="Page"><option value="">Choose…</option>{pages.map((p) => <option key={p.id} value={p.id}>{p.title} (/{p.slug})</option>)}</select>
          : <input value={node.url ?? ""} disabled={!canEdit} onChange={(e) => patch(path, { url: e.target.value })} placeholder={node.kind === "external" ? "https://…" : "/academy"} className={fieldCls} aria-label="URL" />}</div>
        {canEdit && <div className="flex gap-0.5">
          <button type="button" aria-label="Move up" onClick={() => move(path, -1)} className="rounded p-1.5 hover:bg-slate-100"><ArrowUp className="size-4" /></button>
          <button type="button" aria-label="Move down" onClick={() => move(path, 1)} className="rounded p-1.5 hover:bg-slate-100"><ArrowDown className="size-4" /></button>
          <button type="button" aria-label="Make child of previous item" onClick={() => indent(path)} className="rounded p-1.5 hover:bg-slate-100"><ChevronRight className="size-4" /></button>
          <button type="button" aria-label="Move out one level" onClick={() => outdent(path)} className="rounded p-1.5 hover:bg-slate-100"><ChevronLeft className="size-4" /></button>
          <button type="button" aria-label="Remove item" onClick={() => remove(path)} className="rounded p-1.5 text-danger hover:bg-red-50"><Trash2 className="size-4" /></button></div>}
      </div>
      <div className="mt-1 flex gap-4 text-xs"><label className="flex items-center gap-1"><input type="checkbox" disabled={!canEdit} checked={node.visible !== false} onChange={(e) => patch(path, { visible: e.target.checked })} />Visible</label><label className="flex items-center gap-1"><input type="checkbox" disabled={!canEdit} checked={node.target === "_blank"} onChange={(e) => patch(path, { target: e.target.checked ? "_blank" : "_self" })} />Open in new tab</label></div>
      {node.children?.length ? <ul className="mt-2 space-y-2 border-l-2 border-line pl-4">{node.children.map((c, i) => <Row key={i} node={c} path={[...path, i]} />)}</ul> : null}
    </li>
  );

  return (
    <div className="space-y-4">
      {msg?.error && <p role="alert" className="rounded-[10px] bg-red-50 p-3 text-sm text-danger">{msg.error}</p>}
      {msg?.ok && <p role="status" className="rounded-[10px] bg-green-50 p-3 text-sm text-green-800">{msg.ok}</p>}
      <div className="grid gap-3 sm:grid-cols-2"><div><label className={labelCls} htmlFor="mn">Menu name</label><input id="mn" value={name} disabled={!canEdit} onChange={(e) => { setName(e.target.value); setDirty(true); }} className={fieldCls} /></div>
        <div><label className={labelCls} htmlFor="ml">Appears in</label><select id="ml" value={location} disabled={!canEdit || !!menu.id} onChange={(e) => { setLocation(e.target.value); setDirty(true); }} className={fieldCls}>{LOCS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div></div>
      <ul className="space-y-2">{items.map((n, i) => <Row key={i} node={n} path={[i]} />)}</ul>
      {!items.length && <p className="text-sm text-muted">No items yet.</p>}
      {canEdit && <button type="button" onClick={() => mut((n) => [...n, { label: "", kind: "page", visible: true, target: "_self", children: [] }])} className="inline-flex items-center gap-1 text-sm text-royal"><Plus className="size-4" />Add item</button>}
      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
        {canEdit && <button disabled={pending || !dirty && !!menu.id} onClick={() => run(() => saveMenuAction(menu.id, { name, location, items }), (d) => { const id = (d as { id?: string } | undefined)?.id; if (id && !menu.id) router.push(`/admin/cms/navigation?id=${id}`); })} className="rounded-full bg-navy-900 px-5 py-2 text-sm text-white disabled:opacity-50">{pending ? "Saving…" : "Save menu"}</button>}
        {menu.id && canPublish && <button disabled={pending || dirty} onClick={() => run(() => menuActiveAction(menu.id!, !menu.active))} className="rounded-full border border-line-strong px-4 py-2 text-sm disabled:opacity-50">{menu.active ? "Deactivate (restore built-in menu)" : "Make live on the website"}</button>}
        {menu.id && canPublish && !menu.active && <button disabled={pending} onClick={() => { if (confirm("Delete this menu?")) run(() => deleteMenuAction(menu.id!), () => router.push("/admin/cms/navigation")); }} className="rounded-full px-4 py-2 text-sm text-danger">Delete</button>}
        {dirty && <span className="text-sm text-muted">Unsaved changes</span>}
        {menu.id && dirty && canPublish && <span className="text-xs text-muted">Save before changing live status.</span>}
      </div>
    </div>
  );
}
