import { makeIso } from "./iso";

/* ------------------------------------------------------------------
   Bespoke, code-drawn illustrations for each division. Each has its
   own visual language but shares the isometric system and palette.
------------------------------------------------------------------- */

/** Technologies — a processor at the centre of an engineered system. */
export function TechnologiesArt({ className, slice }: { className?: string; slice?: boolean }) {
  const { p, poly, box } = makeIso(200, 70, 26);
  const chip = box(2.2, 2.2, 2.6, 2.6, 0.45);
  const core = box(2.9, 2.9, 1.2, 1.2, 0.2, 0.45);
  const nodesAt: [number, number][] = [
    [0.4, 0.6], [6.6, 0.8], [0.6, 6.4], [6.4, 6.6], [3.5, 0.2], [0.2, 3.5], [6.8, 3.5], [3.5, 6.8],
  ];
  const traces = [
    [p(2.2, 3, 0), p(0.2, 3, 0), p(0.2, 3.5, 0)],
    [p(3, 2.2, 0), p(3, 0.2, 0), p(3.5, 0.2, 0)],
    [p(4.8, 4, 0), p(6.8, 4, 0), p(6.8, 3.5, 0)],
    [p(4, 4.8, 0), p(4, 6.8, 0), p(3.5, 6.8, 0)],
    [p(2.2, 2.6, 0), p(0.4, 2.6, 0), p(0.4, 0.6, 0)],
    [p(4.4, 2.2, 0), p(4.4, 0.8, 0), p(6.6, 0.8, 0)],
    [p(2.6, 4.8, 0), p(2.6, 6.4, 0), p(0.6, 6.4, 0)],
    [p(4.8, 4.6, 0), p(6.4, 4.6, 0), p(6.4, 6.6, 0)],
  ].map((pts) => "M" + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(" L"));

  return (
    <svg viewBox="0 0 400 260" className={className} aria-hidden preserveAspectRatio={slice ? "xMidYMid slice" : undefined}>
      <polygon points={poly([p(0, 0), p(7, 0), p(7, 7), p(0, 7)])} fill="#17254a" stroke="#2a3a66" />
      <g stroke="#22325f" strokeWidth="0.75">
        {Array.from({ length: 6 }, (_, i) => i + 1).map((i) => (
          <g key={i}>
            <line x1={p(i, 0)[0]} y1={p(i, 0)[1]} x2={p(i, 7)[0]} y2={p(i, 7)[1]} />
            <line x1={p(0, i)[0]} y1={p(0, i)[1]} x2={p(7, i)[0]} y2={p(7, i)[1]} />
          </g>
        ))}
      </g>
      <g fill="none" stroke="#527dff" strokeWidth="1.5" strokeLinejoin="round" className="transition-[stroke] duration-500 group-hover:stroke-sky">
        {traces.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
      <g fill="none" stroke="#9ad4ff" strokeWidth="1.5" strokeDasharray="4 8" className="animate-dash opacity-0 transition-opacity duration-500 group-hover:opacity-100">
        {traces.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
      {nodesAt.map(([x, y], i) => {
        const [sx, sy] = p(x, y);
        return (
          <g key={i}>
            <ellipse cx={sx} cy={sy} rx="7" ry="4" fill="#0a9dfc" opacity="0.25" />
            <ellipse cx={sx} cy={sy} rx="3.2" ry="1.9" fill="#0a9dfc" />
          </g>
        );
      })}
      <polygon points={chip.left} fill="#0b2fb0" />
      <polygon points={chip.right} fill="#1a40c8" />
      <polygon points={chip.top} fill="#315bdb" />
      <polygon points={core.left} fill="#0a9dfc" />
      <polygon points={core.right} fill="#2fb0ff" />
      <polygon points={core.top} fill="#9ad4ff" />
    </svg>
  );
}

/** Academy — a code workspace with a learning path of milestones. */
export function AcademyArt({ className, slice }: { className?: string; slice?: boolean }) {
  const lines = [
    { w: 120, c: "#315bdb", i: 0 },
    { w: 160, c: "#697386", i: 1 },
    { w: 96, c: "#0a9dfc", i: 1 },
    { w: 140, c: "#697386", i: 2 },
    { w: 72, c: "#0b2fb0", i: 1 },
    { w: 130, c: "#697386", i: 0 },
  ];
  const milestones = [
    { x: 262, y: 200, label: "Foundations" },
    { x: 290, y: 150, label: "Projects" },
    { x: 318, y: 100, label: "Portfolio" },
  ];
  return (
    <svg viewBox="0 0 400 260" className={className} aria-hidden preserveAspectRatio={slice ? "xMidYMid slice" : undefined}>
      <defs>
        <linearGradient id="aa-path" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#0b2fb0" />
          <stop offset="1" stopColor="#0a9dfc" />
        </linearGradient>
      </defs>
      {/* editor window */}
      <g className="transition-transform duration-700 ease-[var(--ease-out-expo)] group-hover:-translate-y-1">
        <rect x="30" y="38" width="236" height="176" rx="12" fill="#ffffff" stroke="#cfd7e4" />
        <rect x="30" y="38" width="236" height="28" rx="12" fill="#f5f7fa" />
        <rect x="30" y="56" width="236" height="10" fill="#f5f7fa" />
        <circle cx="46" cy="52" r="3.5" fill="#cfd7e4" />
        <circle cx="58" cy="52" r="3.5" fill="#cfd7e4" />
        <circle cx="70" cy="52" r="3.5" fill="#cfd7e4" />
        <rect x="92" y="47" width="64" height="10" rx="5" fill="#eaf0ff" />
        {lines.map((l, idx) => (
          <g key={idx}>
            <text x="44" y={92 + idx * 20} fontSize="9" className="fill-subtle font-mono">
              {String(idx + 1).padStart(2, "0")}
            </text>
            <rect x={66 + l.i * 14} y={85 + idx * 20} width={l.w} height="7" rx="3.5" fill={l.c} opacity={l.c === "#697386" ? 0.25 : 0.85} />
          </g>
        ))}
        <rect x="66" y="203" width="6" height="2" fill="#315bdb" className="animate-[fade-in_1s_steps(2)_infinite]" />
      </g>
      {/* learning path */}
      <path d="M226 238 C 258 232, 262 206, 262 200 S 284 160, 290 150 S 312 110, 318 100" fill="none" stroke="url(#aa-path)" strokeWidth="2.5" strokeLinecap="round" />
      {milestones.map((m, i) => (
        <g key={m.label}>
          <circle cx={m.x} cy={m.y} r="11" fill="#ffffff" stroke="#315bdb" strokeWidth="2" />
          <circle cx={m.x} cy={m.y} r="4.5" fill={i === 2 ? "#0a9dfc" : "#315bdb"} />
          <rect x={m.x + 16} y={m.y - 9} width={m.label.length * 5.6 + 14} height="18" rx="9" fill="#ffffff" stroke="#e3e8f0" />
          <text x={m.x + 23} y={m.y + 3.5} fontSize="9" className="fill-navy-900 font-mono">
            {m.label}
          </text>
        </g>
      ))}
    </svg>
  );
}

/** Innovations — an exploded product assembly with blueprint annotations. */
export function InnovationsArt({ className, slice }: { className?: string; slice?: boolean }) {
  const { p, box } = makeIso(200, 64, 30);
  const parts = [
    { b: box(1.5, 1.5, 3, 3, 0.5, 0), c: ["#0b2fb0", "#1a40c8", "#315bdb"] },
    { b: box(1.5, 1.5, 3, 3, 0.25, 1.4), c: ["#527dff", "#6c8fff", "#a9bcff"] },
    { b: box(2.3, 2.3, 1.4, 1.4, 0.55, 2.3), c: ["#0a9dfc", "#2fb0ff", "#9ad4ff"] },
  ];
  const [ax, ay] = p(4.5, 1.5, 0);
  const [bx, by] = p(4.5, 1.5, 2.85);
  return (
    <svg viewBox="0 0 400 260" className={className} aria-hidden preserveAspectRatio={slice ? "xMidYMid slice" : undefined}>
      <g stroke="#ffffff" strokeOpacity="0.14">
        {Array.from({ length: 13 }, (_, i) => (
          <line key={`v${i}`} x1={i * 32} y1="0" x2={i * 32} y2="260" />
        ))}
        {Array.from({ length: 9 }, (_, i) => (
          <line key={`h${i}`} x1="0" y1={i * 32} x2="400" y2={i * 32} />
        ))}
      </g>
      {parts.map(({ b, c }, i) => (
        <g key={i} className="transition-transform duration-700 ease-[var(--ease-out-expo)]" style={{ transform: `translateY(var(--explode-${i}, 0px))` }}>
          <polygon points={b.left} fill={c[0]} />
          <polygon points={b.right} fill={c[1]} />
          <polygon points={b.top} fill={c[2]} stroke="#ffffff" strokeOpacity="0.4" />
        </g>
      ))}
      {/* dimension line */}
      <g stroke="#ffffff" strokeOpacity="0.7" strokeWidth="1">
        <line x1={ax + 26} y1={ay} x2={bx + 26} y2={by} strokeDasharray="2 4" />
        <line x1={ax + 20} y1={ay} x2={ax + 32} y2={ay} />
        <line x1={bx + 20} y1={by} x2={bx + 32} y2={by} />
      </g>
      <text x={ax + 38} y={(ay + by) / 2 + 3} fontSize="9" fill="#ffffff" fillOpacity="0.8" className="font-mono">
        v0.1
      </text>
      <circle cx="56" cy="210" r="22" fill="none" stroke="#ffffff" strokeOpacity="0.35" strokeDasharray="3 5" />
      <circle cx="56" cy="210" r="4" fill="#9ad4ff" />
      <text x="88" y="213" fontSize="9" fill="#ffffff" fillOpacity="0.75" className="font-mono">
        PROTOTYPE → PRODUCT
      </text>
    </svg>
  );
}
