"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

const layers = [
  { key: "apps", label: "Applications & interfaces", text: "Enterprise platforms, SaaS products, web and mobile applications.", href: "/technologies/software-engineering" },
  { key: "ai", label: "Intelligence", text: "Machine learning, generative AI, retrieval systems and computer vision.", href: "/technologies/artificial-intelligence" },
  { key: "platform", label: "Integration & cloud", text: "APIs, data pipelines, ERP and CRM integration, cloud infrastructure.", href: "/technologies/digital-transformation" },
  { key: "edge", label: "Devices & edge", text: "Firmware, electronics, IoT connectivity and edge computing.", href: "/technologies/embedded-systems" },
  { key: "industrial", label: "Industrial systems", text: "PLC and SCADA integration, monitoring and building automation.", href: "/technologies/industrial-automation" },
];

/** Interactive full-stack diagram: selecting a layer highlights it in the isometric stack. */
export function TechStack() {
  const [active, setActive] = useState(1);
  const n = layers.length;

  return (
    <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
      <ul className="order-2 divide-y divide-white/10 border-y border-white/10 lg:order-1">
        {layers.map((l, i) => (
          <li key={l.key}>
            <Link
              href={l.href}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              className="group grid grid-cols-[2.5rem_1fr_auto] items-start gap-4 py-5"
            >
              <span className={cn("pt-1 font-mono text-xs transition-colors", active === i ? "text-sky" : "text-white/40")}>
                L{n - i}
              </span>
              <span>
                <span className={cn("block font-display text-lg font-semibold transition-colors", active === i ? "text-white" : "text-white/70")}>
                  {l.label}
                </span>
                <span
                  className={cn(
                    "grid transition-[grid-template-rows,opacity] duration-500",
                    active === i ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
                  )}
                >
                  <span className="overflow-hidden">
                    <span className="block pt-1.5 text-[0.9375rem] leading-relaxed text-white/60">{l.text}</span>
                  </span>
                </span>
              </span>
              <ArrowRight
                className={cn("mt-1.5 size-4 transition-all", active === i ? "translate-x-0 text-sky opacity-100" : "-translate-x-1 opacity-0")}
                aria-hidden
              />
            </Link>
          </li>
        ))}
      </ul>

      <div className="relative order-1 mx-auto w-full max-w-md lg:order-2 lg:max-w-none" aria-hidden>
        <svg viewBox="0 0 480 440" className="h-auto w-full">
          <defs>
            <linearGradient id="ts-on" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#3d75f5" />
              <stop offset="1" stopColor="#0a9dfc" />
            </linearGradient>
          </defs>
          {/* draw bottom layer first so upper plates sit on top */}
          {layers.map((l, i) => {
            const y = 60 + i * 70;
            const on = active === i;
            const top = `240,${y} 420,${y + 60} 240,${y + 120} 60,${y + 60}`;
            return (
              <g key={l.key} className="transition-transform duration-500 ease-[var(--ease-out-expo)]" style={{ transform: on ? "translateY(-10px)" : "none" }}>
                <polygon points={`60,${y + 60} 240,${y + 120} 240,${y + 132} 60,${y + 72}`} fill={on ? "#1a40c8" : "#17254a"} />
                <polygon points={`240,${y + 120} 420,${y + 60} 420,${y + 72} 240,${y + 132}`} fill={on ? "#244dd8" : "#1b2a55"} />
                <polygon points={top} fill={on ? "url(#ts-on)" : "#22325f"} fillOpacity={on ? 0.95 : 0.85} stroke="#ffffff" strokeOpacity={on ? 0.5 : 0.12} />
                <text x="440" y={y + 66} fontSize="11" fill="#ffffff" fillOpacity={on ? 0.9 : 0.35} className="font-mono">
                  L{n - i}
                </text>
              </g>
            );
          }).reverse()}
        </svg>
      </div>
    </div>
  );
}
