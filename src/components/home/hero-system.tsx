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
   Coordinate space: 640 × 536, mirrored around x = 320.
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
    y: 24,
    w: 280,
    h: 132,
    accent: "#0b2fb0",
    route: "M300 216 V198 Q300 186 288 186 H176 Q164 186 164 174 V156",
  },
  {
    key: "innov",
    name: "Innovations",
    line: "Products · Research · Systems",
    chips: ["SaaS", "R&D", "Edge AI"],
    icon: FlaskConical,
    x: 336,
    y: 24,
    w: 280,
    h: 132,
    accent: "#0b2fb0",
    route: "M340 216 V198 Q340 186 352 186 H464 Q476 186 476 174 V156",
  },
  {
    key: "academy",
    name: "Academy",
    line: "Programmes · Finishing School",
    chips: ["AI", "Full-stack", "Workshops"],
    icon: GraduationCap,
    x: 24,
    y: 408,
    w: 592,
    h: 104,
    accent: "#0b2fb0",
    route: "M320 324 V408",
  },
];

const systems = [
  { label: "Intelligent models", icon: BrainCircuit, x: 24, y: 224, side: "l", route: "M192 240 H214 C240 240 240 252 266 252" },
  { label: "Industrial control", icon: Factory, x: 24, y: 284, side: "l", route: "M192 300 H214 C240 300 240 288 266 288" },
  { label: "Enterprise platforms", icon: Layers3, x: 448, y: 224, side: "r", route: "M448 240 H426 C400 240 400 252 374 252" },
  { label: "Devices & edge", icon: Cpu, x: 448, y: 284, side: "r", route: "M448 300 H426 C400 300 400 288 374 288" },
];

const chipWidth = (label: string) => label.length * 5.7 + 18;

function Chip({ x, y, label }: { x: number; y: number; label: string }) {
  const w = chipWidth(label);
  return (
    <g>
      <rect x={x} y={y} width={w} height={18} rx={9} fill="#f4f6fa" stroke="#e3e8f0" />
      <text x={x + 9} y={y + 12.5} fontSize="9.5" fill="#182238" className="font-mono">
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
    <div className="relative hidden overflow-hidden rounded-[var(--radius-xl)] bg-white ring-1 ring-line sm:block">
      <svg
        viewBox="0 0 640 536"
        className="block h-auto w-full"
        role="img"
        aria-label="Cognicsa's three divisions — Technologies, Innovations and Academy — connected to a shared engineering core and the systems we build: intelligent models, industrial control, enterprise platforms and edge devices."
      >
        <defs>
          <pattern id="hs-grid" width="20" height="20" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r="0.8" fill="#cfd7e4" />
          </pattern>
        </defs>

        <rect width="640" height="536" fill="url(#hs-grid)" />

        {/* routes */}
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {[...divisions.map((d) => ({ key: d.key, route: d.route, accent: d.accent })), ...systems.map((s) => ({ key: s.label, route: s.route, accent: "#0b2fb0" }))].map((r, i) => {
            const on = active === r.key;
            return (
              <g key={r.key}>
                <path d={r.route} stroke="#cfd7e4" strokeWidth="1.25" />
                <motion.path
                  d={r.route}
                  stroke={r.accent}
                  strokeOpacity={on ? 1 : 0}
                  strokeWidth="1.75"
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{ duration: 1.2, delay: 0.9 + i * 0.08, ease: "easeInOut" }}
                />
                {/* Data pulse — hidden until it starts moving, and via CSS for reduced motion. */}
                <g opacity="0" className="motion-reduce:hidden">
                  <set attributeName="opacity" to="1" begin={`${2 + i * 0.35}s`} />
                  <circle r="2.6" fill={r.accent} />
                  <animateMotion dur={`${2.6 + (i % 3) * 0.5}s`} begin={`${2 + i * 0.35}s`} repeatCount="indefinite" path={r.route} />
                </g>
              </g>
            );
          })}
        </g>

        {/* engineering core */}
        <motion.g {...appear(0.5)}>
          <rect x="266" y="216" width="108" height="108" rx="24" fill="#ffffff" stroke="#101b35" strokeWidth="1.5" />
          <image href="/brand/cognicsa-mark.png" x="290" y="240" width="60" height="60" />
          <rect x="257" y="354" width="126" height="22" rx="11" fill="#ffffff" stroke="#cfd7e4" />
          <text x="320" y="368" textAnchor="middle" fontSize="8.5" fill="#667085" letterSpacing="1.4" className="font-mono">
            ENGINEERING CORE
          </text>
        </motion.g>

        {/* systems */}
        {systems.map((s, i) => {
          const Icon = s.icon;
          return (
            <motion.g key={s.label} {...appear(1.1 + i * 0.08)} onMouseEnter={() => setActive(s.label)} onMouseLeave={() => setActive(null)}>
              <rect x={s.x} y={s.y} width="168" height="32" rx="16" fill="#ffffff" stroke={active === s.label ? "#0b2fb0" : "#cfd7e4"} />
              <Icon x={s.x + 14} y={s.y + 9} width={14} height={14} color="#667085" strokeWidth={1.75} />
              <text x={s.x + 36} y={s.y + 20} fontSize="10.5" fill="#182238">
                {s.label}
              </text>
              <circle cx={s.side === "l" ? s.x + 168 : s.x} cy={s.y + 16} r="3" fill="#ffffff" stroke="#0b2fb0" strokeWidth="1.5" />
            </motion.g>
          );
        })}

        {/* divisions */}
        {divisions.map((d, i) => {
          const Icon = d.icon;
          const on = active === d.key;
          const wide = d.key === "academy";
          // The wide card carries its chips on the right of the header row.
          let cx = wide ? d.x + d.w - 20 - d.chips.reduce((sum, c) => sum + chipWidth(c) + 6, -6) : d.x + 20;
          return (
            <motion.g
              key={d.key}
              {...appear(0.7 + i * 0.12)}
              onMouseEnter={() => setActive(d.key)}
              onMouseLeave={() => setActive(null)}
              className="cursor-default"
            >
              <rect x={d.x} y={d.y} width={d.w} height={d.h} rx="16" fill="#ffffff" />
              <rect x={d.x} y={d.y} width={d.w} height={d.h} rx="16" fill={d.accent} fillOpacity={on ? 0.04 : 0} stroke={on ? d.accent : "#cfd7e4"} className="transition-all duration-300" />
              <rect x={d.x + 20} y={d.y + 20} width="36" height="36" rx="10" fill="#f4f6fa" />
              <Icon x={d.x + 29} y={d.y + 29} width={18} height={18} color={d.accent} strokeWidth={1.75} />
              <text x={d.x + 68} y={d.y + 34} fontSize="8.5" fill="#667085" letterSpacing="1.6" className="font-mono">
                COGNICSA
              </text>
              <text x={d.x + 68} y={d.y + 52} fontSize="17" fontWeight="600" fill="#101b35" className="font-display">
                {d.name}
              </text>
              <text x={d.x + 20} y={d.y + 80} fontSize="11" fill="#667085">
                {d.line}
              </text>
              {d.chips.map((c) => {
                const x = cx;
                cx += chipWidth(c) + 6;
                return <Chip key={c} x={x} y={wide ? d.y + 29 : d.y + 98} label={c} />;
              })}
              <circle
                cx={d.x + d.w / 2}
                cy={wide ? d.y : d.y + d.h}
                r="3.5"
                fill="#ffffff"
                stroke={d.accent}
                strokeWidth="1.75"
              />
            </motion.g>
          );
        })}
      </svg>
    </div>
    </>
  );
}

/** Phone-sized version of the system map, laid out vertically so every label stays legible. */
function HeroSystemCompact() {
  const order = [divisions[0], divisions[2], divisions[1]];
  return (
    <div className="relative overflow-hidden rounded-[var(--radius-xl)] bg-white p-5 ring-1 ring-line sm:hidden" aria-hidden>
      <div className="relative flex items-center gap-4">
        <span className="flex size-16 shrink-0 items-center justify-center rounded-[16px] bg-white ring-1 ring-navy-900">
          <Image src={mark} alt="" width={40} height={40} className="size-10" />
        </span>
        <span>
          <span className="block font-mono text-[0.625rem] tracking-[0.16em] text-muted uppercase">Engineering core</span>
          <span className="mt-1 block text-sm text-ink">Three divisions, one standard</span>
        </span>
      </div>
      <ol className="relative mt-5 space-y-3 border-l border-line-strong pl-5">
        {order.map((d) => {
          const Icon = d.icon;
          return (
            <li key={d.key} className="relative rounded-[12px] border border-line bg-white p-4">
              <span className="absolute top-1/2 -left-[1.6rem] size-2.5 -translate-y-1/2 rounded-full border-2 bg-white" style={{ borderColor: d.accent }} />
              <div className="flex items-center gap-3">
                <span className="flex size-8 items-center justify-center rounded-[8px] bg-mist" style={{ color: d.accent }}>
                  <Icon className="size-4" strokeWidth={1.75} />
                </span>
                <span>
                  <span className="block text-[0.9375rem] font-semibold text-navy-900">{d.name}</span>
                  <span className="block text-xs text-muted">{d.line}</span>
                </span>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {d.chips.map((c) => (
                  <span key={c} className="rounded-full border border-line bg-mist px-2.5 py-0.5 font-mono text-[0.625rem] text-ink">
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
            <span key={s.label} className="flex items-center gap-2 rounded-[8px] border border-line bg-white px-2.5 py-2 text-[0.6875rem] text-ink">
              <Icon className="size-3.5 shrink-0 text-muted" strokeWidth={1.75} />
              {s.label}
            </span>
          );
        })}
      </div>
    </div>
  );
}
