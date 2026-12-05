"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { AcademyArt, InnovationsArt, TechnologiesArt } from "@/components/visuals/division-art";

const panels = [
  {
    index: "01",
    name: "Cognicsa Technologies",
    title: "Engineering Intelligent Solutions.",
    text: "From enterprise software and artificial intelligence to embedded engineering and industrial automation, we build technology that solves real-world challenges.",
    tags: ["Artificial Intelligence", "Enterprise Software", "Embedded & IoT", "Industrial Automation"],
    cta: "Explore Technologies",
    href: "/technologies",
    Art: TechnologiesArt,
    theme: "dark" as const,
    bg: "bg-navy-900",
  },
  {
    index: "02",
    name: "Cognicsa Academy",
    title: "Developing Tomorrow's Technology Professionals.",
    text: "Practical learning, advanced technical training and professional development designed to prepare people for the technology industry.",
    tags: ["AI & Applied Technology", "Software Development", "AI Finishing School", "Workshops"],
    cta: "Explore Academy",
    href: "/academy",
    Art: AcademyArt,
    theme: "light" as const,
    bg: "bg-[linear-gradient(165deg,#eef3ff_0%,#e6f4ff_55%,#f4f6fa_100%)]",
  },
  {
    index: "03",
    name: "Cognicsa Innovations",
    title: "Turning Ideas Into Technology.",
    text: "Exploring new possibilities through product development, research, intelligent systems and engineering innovation.",
    tags: ["Product Development", "Research & Development", "Intelligent Systems", "SaaS"],
    cta: "Explore Innovations",
    href: "/innovations",
    Art: InnovationsArt,
    theme: "dark" as const,
    bg: "bg-[linear-gradient(155deg,#2a55e0_0%,#0b2fb0_50%,#101b35_100%)]",
  },
];

/**
 * Three editorial division panels. On desktop the focused panel expands
 * (hover or keyboard focus); on smaller screens they stack as full cards.
 */
export function DivisionPanels() {
  const [active, setActive] = useState(0);

  return (
    <ul className="flex flex-col gap-4 lg:h-[40rem] lg:flex-row">
      {panels.map((p, i) => {
        const on = active === i;
        const dark = p.theme === "dark";
        return (
          <li
            key={p.href}
            onMouseEnter={() => setActive(i)}
            onFocus={() => setActive(i)}
            className={cn(
              "group/panel relative min-w-0 overflow-hidden rounded-[var(--radius-xl)] transition-[flex-grow,box-shadow] duration-700 ease-[var(--ease-out-expo)] lg:basis-0",
              p.bg,
              on ? "lg:grow-[2.3] shadow-lift" : "lg:grow",
              !dark && "ring-1 ring-line",
            )}
          >
            <Link href={p.href} className="absolute inset-0 z-10 rounded-[var(--radius-xl)]" aria-label={`${p.cta}: ${p.name}`} />

            {/* art */}
            <div className="relative h-60 overflow-hidden [mask-image:linear-gradient(to_bottom,black_65%,transparent)] sm:h-72 lg:absolute lg:inset-x-0 lg:top-0 lg:h-[50%]">
              <p.Art
                slice
                className={cn(
                  "h-full w-full transition-transform duration-1000 ease-[var(--ease-out-expo)]",
                  on ? "scale-100" : "scale-[1.08]",
                )}
              />
            </div>

            <span className={cn("absolute top-6 left-7 font-mono text-xs tracking-[0.14em]", dark ? "text-white/60" : "text-royal")}>
              {p.index}
            </span>

            {/* copy */}
            <div className="relative flex flex-col p-7 pt-2 lg:absolute lg:inset-x-0 lg:bottom-0 lg:p-8">
              <p className={cn("font-mono text-[0.6875rem] tracking-[0.14em] uppercase", dark ? "text-sky" : "text-royal")}>{p.name}</p>
              <h3
                className={cn(
                  "mt-3 font-display text-2xl leading-[1.15] font-semibold tracking-tight sm:text-[1.75rem]",
                  dark ? "text-white" : "text-navy-900",
                  "lg:max-w-[26rem]",
                )}
              >
                {p.title}
              </h3>
              <div
                className={cn(
                  "grid transition-[grid-template-rows,opacity] duration-700 ease-[var(--ease-out-expo)]",
                  on ? "grid-rows-[1fr] opacity-100" : "grid-rows-[1fr] opacity-100 lg:grid-rows-[0fr] lg:opacity-0",
                )}
              >
                <div className="overflow-hidden">
                  <p className={cn("mt-4 max-w-md leading-relaxed lg:min-w-[22rem]", dark ? "text-white/70" : "text-muted")}>{p.text}</p>
                  <ul className="mt-5 flex flex-wrap gap-2 lg:min-w-[22rem]">
                    {p.tags.map((t) => (
                      <li
                        key={t}
                        className={cn(
                          "rounded-full px-3 py-1 text-xs",
                          dark ? "border border-white/15 bg-white/5 text-white/80" : "border border-line bg-white/80 text-ink",
                        )}
                      >
                        {t}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <span
                className={cn(
                  "mt-6 inline-flex w-fit items-center gap-2 text-[0.9375rem] font-semibold",
                  dark ? "text-white" : "text-navy-900",
                )}
              >
                {p.cta}
                <span
                  className={cn(
                    "flex size-8 items-center justify-center rounded-full transition-[background-color,transform] duration-300 group-hover/panel:translate-x-1",
                    dark ? "bg-white text-navy-900" : "bg-navy-900 text-white",
                  )}
                >
                  <ArrowRight className="size-4" aria-hidden />
                </span>
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
