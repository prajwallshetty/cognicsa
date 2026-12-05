"use client";

import { motion } from "framer-motion";
import { useState } from "react";
import Image from "next/image";
import mark from "../../../public/brand/cognicsa-mark.png";
import { BrainCircuit, Cpu, Factory, FlaskConical, GraduationCap, Layers3, type LucideIcon } from "lucide-react";

/* ------------------------------------------------------------------
   Hero system map — the three divisions connected to one engineering
   core, with the systems Cognicsa works across. Pure SVG so the whole
   composition (text included) scales as one unit on every screen.
   Coordinate space: 640 × 560.
------------------------------------------------------------------- */

type Division = {
  key: string;
  name: string;
  line: string;
  chips: string[];
  icon: LucideIcon;
  x: number;
  y: number;
  w: number;
  h: number;
  accent: string;
  route: string;
};

const divisions: Division[] = [
  {
    key: "tech",
    name: "Technologies",
    line: "Software · AI · Engineering",
    chips: ["AI / ML", "Enterprise", "Embedded"],
    icon: Cpu,
    x: 24,
    y: 28,
    w: 236,
    h: 132,
    accent: "#3d75f5",
    route: "M300 228 V212 Q300 200 288 200 H154 Q142 200 142 188 V160",
  },
  {
    key: "innov",
    name: "Innovations",
    line: "Products · Research · Systems",
    chips: ["SaaS", "R&D", "Edge AI"],
    icon: FlaskConical,
    x: 380,
    y: 28,
    w: 236,
    h: 132,
    accent: "#8ea8ff",
    route: "M340 228 V212 Q340 200 352 200 H486 Q498 200 498 188 V160",
  },
  {
    key: "academy",
    name: "Academy",
    line: "Programmes · Finishing School",
    chips: ["AI", "Full-stack", "Workshops"],
    icon: GraduationCap,
    x: 202,
    y: 412,
    w: 236,
    h: 124,
    accent: "#0a9dfc",
    route: "M320 344 V412",
  },
];

const systems = [
  { label: "Intelligent models", icon: BrainCircuit, x: 24, y: 232, side: "l", route: "M182 246 H214 V270 H262" },
  { label: "Industrial control", icon: Factory, x: 24, y: 300, side: "l", route: "M182 314 H214 V302 H262" },
  { label: "Enterprise platforms", icon: Layers3, x: 458, y: 232, side: "r", route: "M458 246 H426 V270 H378" },
  { label: "Devices & edge", icon: Cpu, x: 458, y: 300, side: "r", route: "M458 314 H426 V302 H378" },
];

const spark = [10, 18, 14, 24, 20, 30, 26, 38, 33, 44, 40, 52];

function Chip({ x, y, label }: { x: number; y: number; label: string }) {
  const w = label.length * 5.7 + 16;
  return (
    <g>
      <rect x={x} y={y} width={w} height={18} rx={9} fill="#ffffff" fillOpacity="0.06" stroke="#ffffff" strokeOpacity="0.12" />
      <text x={x + 8} y={y + 12.5} fontSize="9.5" fill="#ffffff" fillOpacity="0.8" className="font-mono">
        {label}
      </text>
    </g>
  );
}

export function HeroSystem() {
  const [active, setActive] = useState<string | null>(null);

  const ease = [0.16, 1, 0.3, 1] as const;
  const appear = (delay: number) => ({
    initial: { opacity: 0, y: 10 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.9, delay, ease },
  });

  return (
    <>
    <HeroSystemCompact />
    <div className="relative hidden overflow-hidden rounded-[var(--radius-xl)] bg-navy-950 shadow-[0_40px_80px_-40px_rgb(16_27_53/0.6)] ring-1 ring-navy-900 sm:block">
      <svg
        viewBox="0 0 640 560"
        className="block h-auto w-full"
        role="img"
        aria-label="Cognicsa's three divisions — Technologies, Innovations and Academy — connected to a shared engineering core and the systems we build: intelligent models, industrial control, enterprise platforms and edge devices."
      >
        <defs>
          <pattern id="hs-grid" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M20 0H0V20" fill="none" stroke="#ffffff" strokeOpacity="0.045" />
          </pattern>
          <pattern id="hs-grid-major" width="80" height="80" patternUnits="userSpaceOnUse">
            <path d="M80 0H0V80" fill="none" stroke="#ffffff" strokeOpacity="0.07" />
          </pattern>
          <radialGradient id="hs-glow" cx="50%" cy="52%" r="50%">
            <stop offset="0" stopColor="#244dd8" stopOpacity="0.55" />
            <stop offset="1" stopColor="#244dd8" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="hs-core" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#1b2a55" />
            <stop offset="1" stopColor="#101b35" />
          </linearGradient>
          <linearGradient id="hs-card" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#17254a" />
            <stop offset="1" stopColor="#111c3a" />
          </linearGradient>
        </defs>

        <rect width="640" height="560" fill="url(#hs-grid)" />
        <rect width="640" height="560" fill="url(#hs-grid-major)" />
        <ellipse cx="320" cy="290" rx="300" ry="240" fill="url(#hs-glow)" />

        {/* registration marks */}
        <g stroke="#ffffff" strokeOpacity="0.25" strokeWidth="1">
          <path d="M8 18V8H18M622 8H632V18M632 542V552H622M18 552H8V542" fill="none" />
        </g>

        {/* routes */}
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {[...divisions.map((d) => ({ key: d.key, route: d.route, accent: d.accent })), ...systems.map((s) => ({ key: s.label, route: s.route, accent: "#3d75f5" }))].map((r, i) => {
            const on = active === r.key;
            return (
              <g key={r.key}>
                <path d={r.route} stroke="#ffffff" strokeOpacity={on ? 0.35 : 0.14} strokeWidth="1.25" />
                <motion.path
                  d={r.route}
                  stroke={r.accent}
                  strokeWidth={on ? 2.25 : 1.5}
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{ duration: 1.2, delay: 0.9 + i * 0.08, ease: "easeInOut" }}
                />
                {/* Data pulse — hidden via CSS for reduced motion (keeps SSR markup identical). */}
                <circle r="2.6" fill="#ffffff" className="motion-reduce:hidden">
                  <animateMotion dur={`${2.6 + (i % 3) * 0.5}s`} begin={`${2 + i * 0.35}s`} repeatCount="indefinite" path={r.route} />
                </circle>
              </g>
            );
          })}
        </g>

        {/* engineering core */}
        <motion.g {...appear(0.5)}>
          <circle cx="320" cy="286" r="92" fill="none" stroke="#ffffff" strokeOpacity="0.08" />
          <circle cx="320" cy="286" r="74" fill="none" stroke="#3d75f5" strokeOpacity="0.45" strokeDasharray="2 6" className="origin-[320px_286px] animate-[spin_60s_linear_infinite]" />
          <rect x="264" y="230" width="112" height="112" rx="22" fill="url(#hs-core)" stroke="#3d75f5" strokeOpacity="0.6" />
          <rect x="276" y="242" width="88" height="88" rx="16" fill="#ffffff" />
          <image href="/brand/cognicsa-mark.png" x="290" y="256" width="60" height="60" />
          <text x="330" y="376" fontSize="8.5" fill="#ffffff" fillOpacity="0.45" letterSpacing="1.8" className="font-mono">
            ENGINEERING CORE
          </text>
        </motion.g>

        {/* systems */}
        {systems.map((s, i) => {
          const Icon = s.icon;
          return (
            <motion.g key={s.label} {...appear(1.1 + i * 0.08)} onMouseEnter={() => setActive(s.label)} onMouseLeave={() => setActive(null)}>
              <rect x={s.x} y={s.y} width="158" height="28" rx="8" fill="#111c3a" stroke="#ffffff" strokeOpacity={active === s.label ? 0.35 : 0.12} />
              <Icon x={s.x + 9} y={s.y + 7} width={14} height={14} color="#6c9bff" strokeWidth={1.75} />
              <text x={s.x + 30} y={s.y + 18} fontSize="10.5" fill="#ffffff" fillOpacity="0.85">
                {s.label}
              </text>
              <circle cx={s.side === "l" ? s.x + 158 : s.x} cy={s.y + 14} r="3" fill="#0a1226" stroke="#3d75f5" strokeWidth="1.5" />
            </motion.g>
          );
        })}

        {/* divisions */}
        {divisions.map((d, i) => {
          const Icon = d.icon;
          const on = active === d.key;
          let cx = d.x + 16;
          return (
            <motion.g
              key={d.key}
              {...appear(0.7 + i * 0.12)}
              onMouseEnter={() => setActive(d.key)}
              onMouseLeave={() => setActive(null)}
              className="cursor-default"
            >
              <rect x={d.x} y={d.y} width={d.w} height={d.h} rx="14" fill="url(#hs-card)" stroke={on ? d.accent : "#ffffff"} strokeOpacity={on ? 0.9 : 0.12} />
              <rect x={d.x} y={d.y} width="3" height={d.h} rx="1.5" fill={d.accent} />
              <rect x={d.x + 16} y={d.y + 16} width="30" height="30" rx="8" fill={d.accent} fillOpacity="0.16" />
              <Icon x={d.x + 23} y={d.y + 23} width={16} height={16} color={d.accent} strokeWidth={1.75} />
              <text x={d.x + 56} y={d.y + 28} fontSize="8.5" fill="#ffffff" fillOpacity="0.45" letterSpacing="1.6" className="font-mono">
                COGNICSA
              </text>
              <text x={d.x + 56} y={d.y + 43} fontSize="15" fontWeight="600" fill="#ffffff" className="font-display">
                {d.name}
              </text>
              <text x={d.x + 16} y={d.y + 70} fontSize="10.5" fill="#ffffff" fillOpacity="0.6">
                {d.line}
              </text>
              {d.chips.map((c) => {
                const x = cx;
                cx += c.length * 5.7 + 22;
                return <Chip key={c} x={x} y={d.y + d.h - 36} label={c} />;
              })}
              <circle
                cx={d.key === "academy" ? d.x + d.w / 2 : d.x + 118}
                cy={d.key === "academy" ? d.y : d.y + d.h}
                r="3.5"
                fill="#0a1226"
                stroke={d.accent}
                strokeWidth="1.75"
              />
            </motion.g>
          );
        })}

        {/* telemetry widget */}
        <motion.g {...appear(1.5)}>
          <rect x="24" y="412" width="160" height="124" rx="12" fill="#111c3a" stroke="#ffffff" strokeOpacity="0.1" />
          <text x="38" y="434" fontSize="8.5" fill="#ffffff" fillOpacity="0.45" letterSpacing="1.4" className="font-mono">
            SIGNAL · EDGE → CLOUD
          </text>
          <polyline
            points={spark.map((v, i) => `${38 + i * 12},${516 - v}`).join(" ")}
            fill="none"
            stroke="#0a9dfc"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <polygon points={`38,516 ${spark.map((v, i) => `${38 + i * 12},${516 - v}`).join(" ")} 170,516`} fill="#0a9dfc" fillOpacity="0.1" />
          <line x1="38" y1="516" x2="170" y2="516" stroke="#ffffff" strokeOpacity="0.15" />
        </motion.g>

        {/* code widget */}
        <motion.g {...appear(1.6)}>
          <rect x="456" y="412" width="160" height="124" rx="12" fill="#111c3a" stroke="#ffffff" strokeOpacity="0.1" />
          <circle cx="472" cy="428" r="3" fill="#ffffff" fillOpacity="0.2" />
          <circle cx="482" cy="428" r="3" fill="#ffffff" fillOpacity="0.2" />
          <circle cx="492" cy="428" r="3" fill="#ffffff" fillOpacity="0.2" />
          {[
            { t: "build(", c: "#8ea8ff", rest: "system)" },
            { t: "  .integrate(", c: "#ffffff", rest: "ai)" },
            { t: "  .connect(", c: "#ffffff", rest: "devices)" },
            { t: "  .deploy()", c: "#ffffff", rest: "" },
            { t: "✓ ", c: "#34d399", rest: "validated" },
          ].map((l, i) => (
            <text key={i} x="468" y={452 + i * 16} fontSize="9.5" className="font-mono" xmlSpace="preserve">
              <tspan fill={l.c} fillOpacity={l.c === "#ffffff" ? 0.75 : 1}>
                {l.t}
              </tspan>
              <tspan fill="#0a9dfc">{l.rest}</tspan>
            </text>
          ))}
        </motion.g>
      </svg>
    </div>
    </>
  );
}

/** Phone-sized version of the system map, laid out vertically so every label stays legible. */
function HeroSystemCompact() {
  const order = [divisions[0], divisions[2], divisions[1]];
  return (
    <div className="relative overflow-hidden rounded-[var(--radius-xl)] bg-navy-950 p-5 shadow-[0_30px_60px_-30px_rgb(16_27_53/0.6)] sm:hidden" aria-hidden>
      <div className="bg-grid-dark absolute inset-0 opacity-80" />
      <div className="absolute top-10 left-1/2 h-56 w-56 -translate-x-1/2 rounded-full bg-royal/40 blur-3xl" />
      <div className="relative flex items-center gap-4">
        <span className="flex size-16 shrink-0 items-center justify-center rounded-[16px] bg-white ring-4 ring-royal/40">
          <Image src={mark} alt="" width={40} height={40} className="size-10" />
        </span>
        <span>
          <span className="block font-mono text-[0.625rem] tracking-[0.16em] text-white/45 uppercase">Engineering core</span>
          <span className="mt-1 block text-sm text-white/80">Three divisions, one standard</span>
        </span>
      </div>
      <ol className="relative mt-5 space-y-3 border-l border-electric/50 pl-5">
        {order.map((d) => {
          const Icon = d.icon;
          return (
            <li key={d.key} className="relative rounded-[12px] border border-white/10 bg-[#111c3a] p-4">
              <span className="absolute top-1/2 -left-[1.6rem] size-2.5 -translate-y-1/2 rounded-full border-2 bg-navy-950" style={{ borderColor: d.accent }} />
              <div className="flex items-center gap-3">
                <span className="flex size-8 items-center justify-center rounded-[8px]" style={{ background: `${d.accent}29`, color: d.accent }}>
                  <Icon className="size-4" strokeWidth={1.75} />
                </span>
                <span>
                  <span className="block text-[0.9375rem] font-semibold text-white">{d.name}</span>
                  <span className="block text-xs text-white/55">{d.line}</span>
                </span>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {d.chips.map((c) => (
                  <span key={c} className="rounded-full border border-white/12 bg-white/5 px-2.5 py-0.5 font-mono text-[0.625rem] text-white/75">
                    {c}
                  </span>
                ))}
              </div>
            </li>
          );
        })}
      </ol>
      <div className="relative mt-4 grid grid-cols-2 gap-2">
        {systems.map((s) => {
          const Icon = s.icon;
          return (
            <span key={s.label} className="flex items-center gap-2 rounded-[8px] border border-white/10 bg-[#111c3a] px-2.5 py-2 text-[0.6875rem] text-white/75">
              <Icon className="size-3.5 shrink-0 text-[#6c9bff]" strokeWidth={1.75} />
              {s.label}
            </span>
          );
        })}
      </div>
    </div>
  );
}
