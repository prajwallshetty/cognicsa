"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Search } from "lucide-react";
import { Table, fieldCls, td, th } from "@/components/admin/ui";

export type Col = { key: string; label: string; fmt?: "text" | "int" | "dec1" | "pct" | "pct2" | "sec" | "badge"; align?: "right" };
export type Row = { id: string; href?: string; group?: string } & Record<string, string | number | null | undefined>;

const render = (v: string | number | null | undefined, f: Col["fmt"]) => {
  if (v == null || v === "") return "—";
  if (typeof v === "string") return v;
  switch (f) {
    case "pct": return `${(v * 100).toFixed(1)}%`;
    case "pct2": return `${(v * 100).toFixed(2)}%`;
    case "dec1": return v.toFixed(1);
    case "sec": return v >= 60 ? `${Math.floor(v / 60)}m ${Math.round(v % 60)}s` : `${Math.round(v)}s`;
    default: return v.toLocaleString("en-IN", { maximumFractionDigits: 0 });
  }
};

/** Client-side sortable, searchable table with an optional group filter. Values are plain data so it can be fed from server components. */
export function DataTable({ columns, rows, searchKeys, filterLabel, pageSize = 25, empty = "No rows." }: { columns: Col[]; rows: Row[]; searchKeys?: string[]; filterLabel?: string; pageSize?: number; empty?: string }) {
  const [q, setQ] = useState(""), [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null), [group, setGroup] = useState(""), [shown, setShown] = useState(pageSize);
  const groups = useMemo(() => [...new Set(rows.map((r) => r.group).filter(Boolean))] as string[], [rows]);
  const view = useMemo(() => {
    let r = rows;
    if (group) r = r.filter((x) => x.group === group);
    if (q.trim()) { const n = q.trim().toLowerCase(); r = r.filter((x) => (searchKeys ?? columns.map((c) => c.key)).some((k) => String(x[k] ?? "").toLowerCase().includes(n))); }
    if (sort) r = [...r].sort((a, b) => { const x = a[sort.key], y = b[sort.key]; if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1; return (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y))) * sort.dir; });
    return r;
  }, [rows, q, sort, group, searchKeys, columns]);
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <label className="relative min-w-52 flex-1"><span className="sr-only">Search</span><Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted" aria-hidden /><input className={`${fieldCls} pl-9`} placeholder="Search…" value={q} onChange={(e) => { setQ(e.target.value); setShown(pageSize); }} /></label>
        {groups.length > 1 && <label><span className="sr-only">{filterLabel ?? "Filter"}</span><select className={`${fieldCls} w-auto`} value={group} onChange={(e) => { setGroup(e.target.value); setShown(pageSize); }}><option value="">{filterLabel ?? "All types"}</option>{groups.map((g) => <option key={g}>{g}</option>)}</select></label>}
        <span className="text-xs text-muted" aria-live="polite">{view.length} of {rows.length}</span>
      </div>
      <Table>
        <thead className="bg-mist"><tr>{columns.map((c) => (
          <th key={c.key} className={`${th} ${c.align === "right" ? "text-right" : ""}`} aria-sort={sort?.key === c.key ? (sort.dir === 1 ? "ascending" : "descending") : "none"}>
            <button type="button" className="inline-flex items-center gap-1 uppercase hover:text-navy-900" onClick={() => setSort((s) => (s?.key === c.key ? { key: c.key, dir: (s.dir * -1) as 1 | -1 } : { key: c.key, dir: c.fmt && c.fmt !== "text" && c.fmt !== "badge" ? -1 : 1 }))}>{c.label}{sort?.key === c.key && (sort.dir === 1 ? <ArrowUp className="size-3" aria-hidden /> : <ArrowDown className="size-3" aria-hidden />)}</button>
          </th>))}</tr></thead>
        <tbody className="divide-y divide-line">
          {view.slice(0, shown).map((r, ri) => (
            <tr key={r.id} data-row className="hover:bg-mist/60">
              {columns.map((c, ci) => <td key={c.key} className={`${td} ${c.align === "right" ? "text-right tabular-nums" : ""} ${ci === 0 ? "max-w-xs break-words" : ""}`}>{ci === 0 && r.href ? <Link href={r.href} className="font-medium text-royal hover:underline">{render(r[c.key], c.fmt)}</Link> : render(r[c.key], c.fmt)}{ri < 0 && null}</td>)}
            </tr>
          ))}
          {!view.length && <tr><td colSpan={columns.length} className="px-3 py-8 text-center text-sm text-muted">{empty}</td></tr>}
        </tbody>
      </Table>
      {view.length > shown && <button type="button" className="mt-3 text-sm text-royal hover:underline" onClick={() => setShown((s) => s + pageSize)}>Show more ({view.length - shown} remaining)</button>}
    </div>
  );
}
