"use client";

import { motion, type MotionValue, useMotionValue, useSpring, useTransform, useReducedMotion } from "framer-motion";
import { makeIso } from "./iso";

const SIZE = 6;
const GAP = 2.3;
const iso = makeIso(340, 120, 38);
const { p, plate, box, line } = iso;

const layers = [
  { z: 0, label: "01 — ENGINEERING", tone: "base" },
  { z: GAP, label: "02 — INTELLIGENCE", tone: "mid" },
  { z: GAP * 2, label: "03 — INNOVATION", tone: "top" },
] as const;

// Grid lines for a plate at elevation z.
function gridLines(z: number) {
  const out: { x1: number; y1: number; x2: number; y2: number }[] = [];
  for (let i = 1; i < SIZE; i++) {
    out.push(line(p(i, 0, z), p(i, SIZE, z)));
    out.push(line(p(0, i, z), p(SIZE, i, z)));
  }
  return out;
}

// Circuit traces on the middle plate (grid-aligned paths).
const traces = [
  [p(0.5, 1, GAP), p(2, 1, GAP), p(2, 3, GAP), p(4, 3, GAP)],
  [p(1, 5.2, GAP), p(1, 4, GAP), p(3, 4, GAP), p(3, 5.5, GAP)],
  [p(5.5, 0.6, GAP), p(5, 0.6, GAP), p(5, 2, GAP), p(4, 2, GAP), p(4, 3, GAP)],
].map((pts) => "M" + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(" L"));

const nodes = [p(2, 1, GAP), p(4, 3, GAP), p(3, 4, GAP), p(5, 2, GAP), p(1, 4, GAP)];

// Vertical links between layers.
const links: { from: number; a: ReturnType<typeof p>; b: ReturnType<typeof p> }[] = [
  { from: 0, a: p(1.5, 1.5, 0.55), b: p(1.5, 1.5, GAP) },
  { from: 0, a: p(4.5, 4.3, 0.4), b: p(4.5, 4.3, GAP) },
  { from: 1, a: p(4, 3, GAP), b: p(4, 3, GAP * 2) },
  { from: 1, a: p(2, 1, GAP), b: p(2, 1, GAP * 2) },
];

// Blocks on the base (engineering) and top (product) layers.
const baseBlocks = [
  { b: box(0.8, 0.8, 1.4, 1.4, 0.55, 0), c: "navy" },
  { b: box(3.6, 3.6, 1.8, 1.4, 0.4, 0), c: "navy" },
  { b: box(3.8, 0.8, 1.2, 1, 0.8, 0), c: "navy" },
];
const topBlocks = [
  { b: box(1.4, 0.6, 1.4, 1.4, 1.05, GAP * 2), c: "cobalt" },
  { b: box(3.4, 2.4, 1.4, 1.4, 0.6, GAP * 2), c: "sky" },
  { b: box(1.2, 3.4, 1.4, 1.4, 0.3, GAP * 2), c: "royal" },
];

const palettes: Record<string, { top: string; left: string; right: string }> = {
  navy: { top: "#2a3a66", left: "#101b35", right: "#17254a" },
  cobalt: { top: "#3a63ec", left: "#0b2fb0", right: "#1a40c8" },
  sky: { top: "#6cc6ff", left: "#0a9dfc", right: "#2fb0ff" },
  royal: { top: "#8ea8ff", left: "#315bdb", right: "#527dff" },
};

function useLayerShift(sx: MotionValue<number>, sy: MotionValue<number>, k: number) {
  const x = useTransform(sx, (v) => v * k);
  const y = useTransform(sy, (v) => v * k);
  return { x, y };
}

export function HeroVisual() {
  const reduce = useReducedMotion();
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 60, damping: 20 });
  const sy = useSpring(my, { stiffness: 60, damping: 20 });
  const layerShift = [useLayerShift(sx, sy, 4), useLayerShift(sx, sy, 9), useLayerShift(sx, sy, 15)];

  function onMove(e: React.PointerEvent<HTMLDivElement>) {
    if (reduce) return;
    const r = e.currentTarget.getBoundingClientRect();
    mx.set(((e.clientX - r.left) / r.width - 0.5) * 2);
    my.set(((e.clientY - r.top) / r.height - 0.5) * 2);
  }

  return (
    <div
      className="relative aspect-[640/560] w-full"
      onPointerMove={onMove}
      onPointerLeave={() => {
        mx.set(0);
        my.set(0);
      }}
    >
      <div aria-hidden className="absolute inset-[12%] rounded-full bg-[radial-gradient(closest-side,rgb(82_125_255/0.28),transparent)] blur-2xl" />
      <svg viewBox="0 0 640 560" className="relative h-full w-full overflow-visible" role="img" aria-label="Abstract layered engineering structure representing Cognicsa's three divisions">
        <defs>
          <linearGradient id="hv-plate" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffffff" stopOpacity="0.95" />
            <stop offset="1" stopColor="#eaf0ff" stopOpacity="0.85" />
          </linearGradient>
          <linearGradient id="hv-plate-top" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffffff" stopOpacity="0.9" />
            <stop offset="1" stopColor="#e6f4ff" stopOpacity="0.8" />
          </linearGradient>
          <linearGradient id="hv-trace" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#0b2fb0" />
            <stop offset="1" stopColor="#0a9dfc" />
          </linearGradient>
          <filter id="hv-shadow" x="-20%" y="-20%" width="140%" height="160%">
            <feDropShadow dx="0" dy="18" stdDeviation="16" floodColor="#101b35" floodOpacity="0.14" />
          </filter>
        </defs>

        {layers.map((layer, li) => (
          <motion.g
            key={layer.label}
            style={layerShift[li]}
            initial={{ opacity: 0, y: -28 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.2, delay: 0.3 + li * 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
            {/* slab edge for depth */}
            <polygon
              points={iso.poly([p(0, SIZE, layer.z), p(SIZE, SIZE, layer.z), p(SIZE, SIZE, layer.z - 0.12), p(0, SIZE, layer.z - 0.12)])}
              fill="#cfd7e4"
            />
            <polygon
              points={iso.poly([p(SIZE, 0, layer.z), p(SIZE, SIZE, layer.z), p(SIZE, SIZE, layer.z - 0.12), p(SIZE, 0, layer.z - 0.12)])}
              fill="#b9c4d8"
            />
            <polygon
              points={plate(SIZE, layer.z)}
              fill={layer.tone === "top" ? "url(#hv-plate-top)" : "url(#hv-plate)"}
              stroke="#cfd7e4"
              strokeWidth="1"
              filter="url(#hv-shadow)"
            />
            <g stroke={layer.tone === "mid" ? "#c7d4f7" : "#dde4ef"} strokeWidth="0.75">
              {gridLines(layer.z).map((l, i) => (
                <line key={i} {...l} />
              ))}
            </g>
            <text
              x={p(0, SIZE, layer.z)[0] - 6}
              y={p(0, SIZE, layer.z)[1] + 4}
              textAnchor="end"
              className="fill-muted font-mono"
              fontSize="10"
              letterSpacing="1.5"
            >
              {layer.label}
            </text>

            {li === 0 &&
              baseBlocks.map(({ b, c }, i) => (
                <g key={i}>
                  <polygon points={b.left} fill={palettes[c].left} />
                  <polygon points={b.right} fill={palettes[c].right} />
                  <polygon points={b.top} fill={palettes[c].top} />
                </g>
              ))}

            {li === 1 && (
              <g>
                {traces.map((d, i) => (
                  <motion.path
                    key={i}
                    d={d}
                    fill="none"
                    stroke="url(#hv-trace)"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 1.6, delay: 1 + i * 0.2, ease: "easeInOut" }}
                  />
                ))}
                {nodes.map(([x, y], i) => (
                  <motion.g
                    key={i}
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ duration: 0.5, delay: 1.6 + i * 0.08 }}
                    style={{ transformOrigin: `${x}px ${y}px` }}
                  >
                    <ellipse cx={x} cy={y} rx="9" ry="5.2" fill="#527dff" opacity="0.18" />
                    <ellipse cx={x} cy={y} rx="4" ry="2.4" fill="#0b2fb0" />
                  </motion.g>
                ))}
              </g>
            )}

            {li === 2 &&
              topBlocks.map(({ b, c }, i) => (
                <motion.g
                  key={i}
                  initial={{ opacity: 0, y: -14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.9, delay: 1.3 + i * 0.12, ease: [0.16, 1, 0.3, 1] }}
                >
                  <polygon points={b.left} fill={palettes[c].left} />
                  <polygon points={b.right} fill={palettes[c].right} />
                  <polygon points={b.top} fill={palettes[c].top} />
                </motion.g>
              ))}

            {/* links rising to the next layer; drawn before it so the upper plate occludes them */}
            {links
              .filter((l) => l.from === li)
              .map((l, i) => (
                <motion.line
                  key={`link-${i}`}
                  {...line(l.a, l.b)}
                  stroke="#315bdb"
                  strokeWidth="1.25"
                  strokeDasharray="3 5"
                  className="animate-dash"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 0.75 }}
                  transition={{ duration: 0.8, delay: 1.8 + i * 0.1 }}
                />
              ))}
          </motion.g>
        ))}

      </svg>
    </div>
  );
}
