"use client";

import { useId, useMemo, useState } from "react";

export const palette = ["#244dd8", "#0b1b4d", "#17a2b8", "#e8a317", "#7b61ff", "#2e9e6b", "#c2410c"];
const nf = (n: number) => n.toLocaleString("en-IN", { maximumFractionDigits: 1 });
type Series = { name: string; values: number[]; color?: string };

/** Interactive multi-series line/area chart: hover or focus a point to read exact values. */
export function LineChart({ labels, series, height = 240, area = true, empty = "No data in this range." }: { labels: string[]; series: Series[]; height?: number; area?: boolean; empty?: string }) {
  const id = useId();
  const [hover, setHover] = useState<number | null>(null);
  const W = 720, H = height, L = 40, R = 12, T = 12, B = 26;
  const max = useMemo(() => Math.max(1, ...series.flatMap((s) => s.values)), [series]);
  const n = labels.length;
  if (!n || series.every((s) => s.values.every((v) => v === 0))) return <div className="grid place-items-center rounded-[10px] border border-dashed border-line-strong bg-mist text-sm text-muted" style={{ height }}>{empty}</div>;
  const x = (i: number) => L + (n === 1 ? (W - L - R) / 2 : (i / (n - 1)) * (W - L - R));
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  const ticks = [0, 0.5, 1].map((f) => Math.round(max * f));
  const step = Math.max(1, Math.ceil(n / 7));
  const move = (e: React.PointerEvent<SVGSVGElement>) => { const r = e.currentTarget.getBoundingClientRect(); const px = ((e.clientX - r.left) / r.width) * W; setHover(Math.max(0, Math.min(n - 1, Math.round(((px - L) / (W - L - R)) * (n - 1))))); };
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full touch-none" role="img" aria-label={`Chart of ${series.map((s) => s.name).join(", ")} from ${labels[0]} to ${labels[n - 1]}`} onPointerMove={move} onPointerLeave={() => setHover(null)} tabIndex={0} onKeyDown={(e) => { if (e.key === "ArrowRight") setHover((h) => Math.min(n - 1, (h ?? -1) + 1)); if (e.key === "ArrowLeft") setHover((h) => Math.max(0, (h ?? n) - 1)); if (e.key === "Escape") setHover(null); }} onBlur={() => setHover(null)}>
        <defs>{series.map((s, i) => <linearGradient key={i} id={`${id}g${i}`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={s.color ?? palette[i % palette.length]} stopOpacity="0.18" /><stop offset="1" stopColor={s.color ?? palette[i % palette.length]} stopOpacity="0" /></linearGradient>)}</defs>
        {ticks.map((t) => <g key={t}><line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="#e4e8f2" /><text x={L - 6} y={y(t) + 3} fontSize="10" textAnchor="end" fill="#6b7592">{nf(t)}</text></g>)}
        {labels.map((l, i) => i % step === 0 && <text key={i} x={x(i)} y={H - 8} fontSize="10" textAnchor="middle" fill="#6b7592">{l.slice(5) || l}</text>)}
        {series.map((s, si) => {
          const c = s.color ?? palette[si % palette.length];
          const pts = s.values.map((v, i) => `${x(i)},${y(v)}`).join(" ");
          return <g key={si}>{area && si === 0 && n > 1 && <polygon points={`${x(0)},${y(0)} ${pts} ${x(n - 1)},${y(0)}`} fill={`url(#${id}g${si})`} />}<polyline points={pts} fill="none" stroke={c} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />{n === 1 && <circle cx={x(0)} cy={y(s.values[0])} r="3.5" fill={c} />}</g>;
        })}
        {hover != null && <g><line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} stroke="#9aa5c4" strokeDasharray="3 3" />{series.map((s, si) => <circle key={si} cx={x(hover)} cy={y(s.values[hover])} r="4" fill="#fff" stroke={s.color ?? palette[si % palette.length]} strokeWidth="2" />)}</g>}
      </svg>
      {hover != null && (
        <div role="status" className="pointer-events-none absolute top-1 rounded-lg border border-line bg-white px-3 py-2 text-xs shadow-md" style={{ left: `clamp(0px, calc(${(x(hover) / W) * 100}% - 60px), calc(100% - 150px))` }}>
          <p className="font-semibold text-navy-900">{labels[hover]}</p>
          {series.map((s, si) => <p key={si} className="flex items-center gap-1.5 text-muted"><span className="inline-block size-2 rounded-full" style={{ background: s.color ?? palette[si % palette.length] }} />{s.name}: <strong className="text-navy-900">{nf(s.values[hover])}</strong></p>)}
        </div>
      )}
      {series.length > 1 && <ul className="mt-2 flex flex-wrap gap-3 text-xs text-muted">{series.map((s, i) => <li key={i} className="flex items-center gap-1.5"><span className="inline-block size-2 rounded-full" style={{ background: s.color ?? palette[i % palette.length] }} />{s.name}</li>)}</ul>}
    </div>
  );
}

/** Vertical bars (used for weekly and monthly totals). */
export function BarChart({ items, height = 220, color = palette[0], empty = "No data in this range." }: { items: { label: string; value: number }[]; height?: number; color?: string; empty?: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...items.map((i) => i.value));
  if (!items.length || items.every((i) => i.value === 0)) return <div className="grid place-items-center rounded-[10px] border border-dashed border-line-strong bg-mist text-sm text-muted" style={{ height }}>{empty}</div>;
  return (
    <div>
      <div className="flex items-end gap-1.5" style={{ height }} role="img" aria-label="Bar chart">
        {items.map((it, i) => (
          <div key={i} className="group relative flex h-full flex-1 flex-col justify-end" onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)}>
            {hover === i && <span className="absolute -top-1 left-1/2 z-10 -translate-x-1/2 -translate-y-full rounded-md bg-navy-900 px-2 py-1 text-xs whitespace-nowrap text-white">{it.label}: {nf(it.value)}</span>}
            <div className="rounded-t-md transition-all duration-300" style={{ height: `${(it.value / max) * 100}%`, background: hover === i ? "#0b1b4d" : color, minHeight: it.value ? 3 : 0 }} />
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-1.5 text-[10px] text-muted">{items.map((it, i) => <span key={i} className="flex-1 truncate text-center">{it.label.slice(items.length > 12 ? 5 : 0)}</span>)}</div>
    </div>
  );
}
