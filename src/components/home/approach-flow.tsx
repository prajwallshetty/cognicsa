"use client";

import { useRef, useState } from "react";
import { motion, useMotionValueEvent, useScroll, useSpring } from "framer-motion";
import { Compass, DraftingCompass, Wrench, RefreshCcw } from "lucide-react";
import { cn } from "@/lib/utils";

const steps = [
  { n: "01", title: "Discover", text: "Understand the challenge — the business goal, the operational reality and the constraints that matter.", icon: Compass },
  { n: "02", title: "Design", text: "Develop the technical approach: architecture, technology choices and a plan you can review before build.", icon: DraftingCompass },
  { n: "03", title: "Engineer", text: "Build and integrate the solution in iterations, validating against real data and real users.", icon: Wrench },
  { n: "04", title: "Evolve", text: "Optimise and improve continuously, with monitoring and support as needs grow.", icon: RefreshCcw },
];

/** Process flow whose connecting line fills as the section scrolls through view. */
export function ApproachFlow() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 80%", "end 55%"] });
  const progress = useSpring(scrollYProgress, { stiffness: 80, damping: 24 });
  const [reached, setReached] = useState(0);
  useMotionValueEvent(scrollYProgress, "change", (v) => setReached(Math.min(steps.length, Math.floor(v * steps.length + 0.35))));

  return (
    <div ref={ref} className="relative">
      {/* desktop horizontal rail */}
      <div aria-hidden className="absolute top-7 right-[12.5%] left-[12.5%] hidden h-px bg-line-strong lg:block">
        <motion.div className="h-full origin-left bg-gradient-to-r from-cobalt via-royal to-sky" style={{ scaleX: progress }} />
      </div>
      {/* mobile vertical rail */}
      <div aria-hidden className="absolute top-7 bottom-7 left-7 w-px bg-line-strong lg:hidden">
        <motion.div className="h-full w-full origin-top bg-gradient-to-b from-cobalt to-sky" style={{ scaleY: progress }} />
      </div>

      <ol className="relative grid gap-10 lg:grid-cols-4 lg:gap-6">
        {steps.map((s, i) => {
          const on = i < reached;
          return (
            <li key={s.n} className="relative flex gap-6 lg:flex-col lg:items-center lg:text-center">
              <span
                className={cn(
                  "relative z-10 flex size-14 shrink-0 items-center justify-center rounded-full border transition-[background-color,border-color,color,box-shadow] duration-500",
                  on ? "border-royal bg-royal text-white shadow-glow" : "border-line-strong bg-white text-muted",
                )}
              >
                <s.icon className="size-5" strokeWidth={1.75} aria-hidden />
              </span>
              <div className="lg:mt-7 lg:px-3">
                <span className={cn("font-mono text-xs transition-colors", on ? "text-royal" : "text-subtle")}>{s.n}</span>
                <h3 className="mt-2 font-display text-2xl font-semibold">{s.title}</h3>
                <p className="mt-3 leading-relaxed text-muted lg:mx-auto lg:max-w-[16rem]">{s.text}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
