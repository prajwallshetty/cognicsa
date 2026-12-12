"use client";

import { useEffect, useState } from "react";
import { ChevronDown, Wrench } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Stage, XrModule } from "@/lib/content/xr-programme";

const stageTone: Record<Stage, string> = {
  Foundations: "bg-sky-soft text-[#0b6fb3]",
  Core: "bg-royal-soft text-royal",
  "Advanced specialisation": "bg-[#f1edff] text-[#5b3fd6]",
  Capstone: "bg-navy-900 text-white",
};

/**
 * Curriculum accordion with a progress rail: the rail shows where the open module sits in the
 * foundations → core → specialisation → capstone sequence. All module text is in the HTML for search engines.
 */
export function Curriculum({ modules, stages }: { modules: XrModule[]; stages: readonly Stage[] }) {
  const [open, setOpen] = useState<number | null>(0);
  const [filter, setFilter] = useState<Stage | "All">("All");
  // Deep links such as #module-7 (from the audience selector) open that module.
  useEffect(() => {
    const sync = () => {
      const m = /^#module-(\d+)$/.exec(window.location.hash);
      if (m) { setFilter("All"); setOpen(Number(m[1]) - 1); }
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  const used = stages.filter((s) => modules.some((m) => m.stage === s));
  const pct = open == null ? 0 : Math.round(((open + 1) / modules.length) * 100);

  return (
    <div className="mt-12">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter modules by stage">
        {(["All", ...used] as const).map((s) => (
          <button key={s} type="button" aria-pressed={filter === s} onClick={() => setFilter(s)} className={cn("rounded-full border px-4 py-1.5 text-sm transition-colors", filter === s ? "border-navy-900 bg-navy-900 text-white" : "border-line bg-white text-navy-900 hover:border-royal/40")}>
            {s}
          </button>
        ))}
      </div>

      <div className="mt-6 rounded-[var(--radius-lg)] border border-line bg-white p-5" aria-hidden>
        <div className="flex justify-between gap-2 font-mono text-[0.6875rem] tracking-[0.1em] text-subtle uppercase">
          {used.map((s) => <span key={s} className="truncate">{s}</span>)}
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-cloud">
          <div className="h-full rounded-full bg-gradient-to-r from-sky via-royal to-[#6d4cf0] transition-[width] duration-500 ease-out" style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-2 text-xs text-muted">{open == null ? `${modules.length} modules` : `Module ${open + 1} of ${modules.length}`}</p>
      </div>

      <ol className="mt-6 grid gap-3">
        {modules.map((m, i) => {
          if (filter !== "All" && m.stage !== filter) return null;
          const isOpen = open === i;
          return (
            <li key={m.title} id={`module-${i + 1}`} className={cn("scroll-mt-28 rounded-[var(--radius-lg)] border bg-white transition-shadow", isOpen ? "border-royal/40 shadow-soft" : "border-line")}>
              <h3>
                <button type="button" aria-expanded={isOpen} aria-controls={`module-${i + 1}-body`} onClick={() => setOpen(isOpen ? null : i)} className="flex w-full items-center gap-4 px-5 py-5 text-left sm:px-7">
                  <span className="font-mono text-sm text-royal">{String(i + 1).padStart(2, "0")}</span>
                  <span className="flex-1">
                    <span className="block font-display text-lg font-semibold text-navy-900 sm:text-xl">{m.title}</span>
                    <span className="mt-1 block text-sm text-muted">{m.summary}</span>
                  </span>
                  <span className={cn("hidden shrink-0 rounded-full px-3 py-1 text-xs font-medium sm:inline", stageTone[m.stage])}>{m.stage}</span>
                  <ChevronDown className={cn("size-5 shrink-0 text-subtle transition-transform duration-300", isOpen && "rotate-180")} aria-hidden />
                </button>
              </h3>
              <div id={`module-${i + 1}-body`} hidden={!isOpen} className="border-t border-line px-5 pt-5 pb-6 sm:px-7">
                <span className={cn("inline-block rounded-full px-3 py-1 text-xs font-medium sm:hidden", stageTone[m.stage])}>{m.stage}</span>
                <ul className="mt-3 grid gap-2 sm:mt-0 sm:grid-cols-2">
                  {m.topics.map((t) => <li key={t} className="flex items-start gap-2 text-ink"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-royal" aria-hidden /> {t}</li>)}
                </ul>
                {m.practical && (
                  <p className="mt-5 flex items-start gap-3 rounded-[var(--radius-md)] bg-mist p-4 text-sm text-ink">
                    <Wrench className="mt-0.5 size-4 shrink-0 text-royal" aria-hidden />
                    <span><strong className="font-medium text-navy-900">Practical: </strong>{m.practical}</span>
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
