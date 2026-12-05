import { cn } from "@/lib/utils";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import type { Kpi } from "@/lib/analytics/data";
import { palette } from "./charts";

export const nf = (n: number | null | undefined, d = 0) => (n == null ? "—" : n.toLocaleString("en-IN", { maximumFractionDigits: d }));
export const pctOf = (n: number | null | undefined, d = 1) => (n == null ? "—" : `${(n * 100).toFixed(d)}%`);
export const secs = (s: number | null | undefined) => (s == null ? "—" : s >= 60 ? `${Math.floor(s / 60)}m ${Math.round(s % 60)}s` : `${Math.round(s)}s`);

export function Skeleton({ className }: { className?: string }) { return <div aria-hidden className={cn("animate-pulse rounded-[10px] bg-cloud", className)} />; }
export function DashboardSkeleton() {
  return (
    <div role="status" aria-label="Loading analytics" className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-28" />)}</div>
      <Skeleton className="h-72" /><Skeleton className="h-48" />
    </div>
  );
}
export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return <div className="rounded-[var(--radius-md)] border border-dashed border-line-strong bg-mist p-6 text-center"><p className="font-medium text-navy-900">{title}</p>{children && <p className="mx-auto mt-1 max-w-xl text-sm text-muted">{children}</p>}</div>;
}

export function Delta({ change, invert }: { change: number | null; invert?: boolean }) {
  if (change == null) return <span className="text-xs text-subtle">no comparison</span>;
  const up = change > 0.0005, down = change < -0.0005;
  const good = invert ? down : up, bad = invert ? up : down;
  const Icon = up ? ArrowUpRight : down ? ArrowDownRight : Minus;
  return <span className={cn("inline-flex items-center gap-0.5 text-xs font-medium", good ? "text-success" : bad ? "text-danger" : "text-muted")}><Icon className="size-3.5" aria-hidden />{up ? "+" : ""}{(change * 100).toFixed(1)}%</span>;
}

function Area({ values, color = "#244dd8" }: { values: number[]; color?: string }) {
  if (values.length < 2 || values.every((v) => v === 0)) return <div className="h-10" />;
  const max = Math.max(...values, 1), W = 200, H = 40;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * W},${H - 3 - (v / max) * (H - 6)}`).join(" ");
  return <svg viewBox={`0 0 ${W} ${H}`} className="h-10 w-full" preserveAspectRatio="none" aria-hidden><polygon points={`0,${H} ${pts} ${W},${H}`} fill={color} opacity="0.1" /><polyline points={pts} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" /></svg>;
}

export function KpiCard({ k, series }: { k: Kpi; series?: number[] }) {
  const show = (v: number | null) => (k.format === "pct" ? pctOf(v, 2) : nf(v));
  return (
    <div className="group rounded-[var(--radius-md)] border border-line bg-white p-4 transition-shadow hover:shadow-md" data-kpi={k.key}>
      <p className="text-xs font-medium tracking-wide text-muted uppercase">{k.label}</p>
      {k.unavailable ? <p className="mt-2 min-h-[4.5rem] text-sm text-subtle" data-unavailable>Unavailable — {k.unavailable}</p> : (<>
        <div className="mt-1 flex items-baseline justify-between gap-2"><p className="font-display text-2xl font-semibold tracking-tight text-navy-900" data-value>{show(k.value)}</p><Delta change={k.change} /></div>
        <p className="text-xs text-muted">Previous period: {k.prev == null ? "no data" : show(k.prev)}</p>
        <div className="mt-1"><Area values={series ?? k.series} /></div>
      </>)}
      {k.note && <p className="mt-1 text-[11px] leading-snug text-subtle">{k.note}</p>}
    </div>
  );
}

export function Donut({ items, label }: { items: { key: string; value: number }[]; label: string }) {
  const total = items.reduce((a, b) => a + b.value, 0);
  if (!total) return <Empty title={`No ${label.toLowerCase()} data`} />;
  const R = 15.9155;
  const offsets = items.map((_, i) => items.slice(0, i).reduce((a, b) => a + (b.value / total) * 100, 0));
  return (
    <div className="flex flex-wrap items-center gap-4">
      <svg viewBox="0 0 42 42" className="size-36 shrink-0 -rotate-90" role="img" aria-label={label}>
        <circle cx="21" cy="21" r={R} fill="none" stroke="#eef1f8" strokeWidth="6" />
        {items.map((it, i) => { const frac = (it.value / total) * 100; return <circle key={it.key} cx="21" cy="21" r={R} fill="none" stroke={palette[i % palette.length]} strokeWidth="6" strokeDasharray={`${frac} ${100 - frac}`} strokeDashoffset={-offsets[i]}><title>{`${it.key}: ${nf(it.value)} (${frac.toFixed(1)}%)`}</title></circle>; })}
      </svg>
      <ul className="min-w-40 flex-1 space-y-1.5 text-sm">{items.map((it, i) => <li key={it.key} className="flex items-center justify-between gap-3"><span className="flex items-center gap-2"><span className="inline-block size-2.5 rounded-full" style={{ background: palette[i % palette.length] }} />{it.key}</span><span className="text-muted">{nf(it.value)} · {((it.value / total) * 100).toFixed(0)}%</span></li>)}</ul>
    </div>
  );
}

export function HBar({ items, empty = "No data in this range." }: { items: { key: string; value: number; sub?: string }[]; empty?: string }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  if (!items.length) return <Empty title={empty} />;
  return <ul className="space-y-2">{items.map((it) => <li key={it.key}><div className="flex justify-between gap-3 text-sm"><span className="truncate">{it.key}</span><span className="shrink-0 text-muted">{nf(it.value)}{it.sub ? ` · ${it.sub}` : ""}</span></div><div className="mt-1 h-2 overflow-hidden rounded-full bg-cloud"><div className="h-full rounded-full bg-royal transition-all duration-500" style={{ width: `${(it.value / max) * 100}%` }} /></div></li>)}</ul>;
}

export function Funnel({ steps }: { steps: { key: string; label: string; value: number | null; source: string; reliable: boolean; rate: number | null; rateNote?: string }[] }) {
  const max = Math.max(1, ...steps.map((s) => s.value ?? 0));
  return (
    <ol className="space-y-3" aria-label="Enquiry funnel">
      {steps.map((s, i) => (
        <li key={s.key} data-funnel={s.key}>
          <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm"><span className="font-medium text-navy-900">{i + 1}. {s.label}</span><span><strong data-value>{s.value == null ? "unavailable" : nf(s.value)}</strong>{s.rate != null && <span className="ml-2 text-xs text-muted">{pctOf(s.rate)} of previous stage</span>}{s.rate == null && i > 0 && s.rateNote && <span className="ml-2 text-xs text-subtle">{s.rateNote}</span>}</span></div>
          <div className="mt-1 h-3 overflow-hidden rounded-full bg-cloud"><div className="h-full rounded-full transition-all duration-500" style={{ width: `${((s.value ?? 0) / max) * 100}%`, background: s.reliable ? "#244dd8" : "#9db3f0" }} /></div>
          <p className="mt-0.5 text-[11px] text-subtle">{s.source}</p>
        </li>
      ))}
    </ol>
  );
}
