"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Clock, MonitorSmartphone, Plus } from "lucide-react";
import { courses, tracks } from "@/lib/content/academy";
import { cn } from "@/lib/utils";

const filterTracks = tracks.filter((t) => courses.some((c) => c.track === t.id));

/** Filterable course catalogue with expandable syllabus details. */
export function CourseCatalogue() {
  const [active, setActive] = useState<string>("all");
  const [open, setOpen] = useState<string | null>(null);
  const list = active === "all" ? courses : courses.filter((c) => c.track === active);

  return (
    <div>
      <div role="group" aria-label="Filter courses by track" className="flex flex-wrap gap-2">
        {[{ id: "all", title: "All courses" }, ...filterTracks].map((t) => (
          <button
            key={t.id}
            type="button"
            aria-pressed={active === t.id}
            onClick={() => setActive(t.id)}
            className={cn(
              "rounded-full border px-4 py-2 text-sm font-medium transition-colors",
              active === t.id ? "border-navy-900 bg-navy-900 text-white" : "border-line-strong bg-white text-navy-900 hover:border-navy-900",
            )}
          >
            {t.title}
          </button>
        ))}
      </div>

      <motion.ul layout className="mt-10 grid gap-4 lg:grid-cols-2">
        <AnimatePresence initial={false} mode="popLayout">
          {list.map((c) => {
            const isOpen = open === c.id;
            const track = tracks.find((t) => t.id === c.track)!;
            return (
              <motion.li
                layout
                key={c.id}
                id={c.id}
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.35 }}
                className="scroll-mt-28 rounded-[var(--radius-lg)] border border-line bg-white p-7 transition-shadow hover:shadow-soft"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-royal-soft px-2.5 py-0.5 font-mono text-[0.6875rem] tracking-wide text-royal uppercase">{track.title}</span>
                  <span className="rounded-full bg-cloud px-2.5 py-0.5 font-mono text-[0.6875rem] tracking-wide text-muted uppercase">{c.level}</span>
                </div>
                <h3 className="mt-5 font-display text-2xl font-semibold">{c.title}</h3>
                <p className="mt-2 leading-relaxed text-muted">{c.summary}</p>
                <dl className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink">
                  <div className="flex items-center gap-2">
                    <dt className="sr-only">Duration</dt>
                    <Clock className="size-4 text-royal" aria-hidden />
                    <dd>{c.duration}</dd>
                  </div>
                  <div className="flex items-center gap-2">
                    <dt className="sr-only">Mode</dt>
                    <MonitorSmartphone className="size-4 text-royal" aria-hidden />
                    <dd>{c.mode}</dd>
                  </div>
                </dl>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`${c.id}-details`}
                  onClick={() => setOpen(isOpen ? null : c.id)}
                  className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-royal hover:text-cobalt"
                >
                  <Plus className={cn("size-4 transition-transform duration-300", isOpen && "rotate-45")} aria-hidden />
                  {isOpen ? "Hide syllabus" : "Syllabus & outcomes"}
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      id={`${c.id}-details`}
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.4 }}
                      className="overflow-hidden"
                    >
                      <div className="mt-6 grid gap-6 border-t border-line pt-6 sm:grid-cols-2">
                        <div>
                          <h4 className="font-mono text-xs tracking-[0.12em] text-subtle uppercase">Modules</h4>
                          <ol className="mt-3 space-y-2 text-sm text-ink">
                            {c.modules.map((m, i) => (
                              <li key={m} className="flex gap-3">
                                <span className="font-mono text-xs text-royal">{String(i + 1).padStart(2, "0")}</span>
                                {m}
                              </li>
                            ))}
                          </ol>
                        </div>
                        <div>
                          <h4 className="font-mono text-xs tracking-[0.12em] text-subtle uppercase">You will be able to</h4>
                          <ul className="mt-3 space-y-2 text-sm text-ink">
                            {c.outcomes.map((o) => (
                              <li key={o} className="flex gap-2.5">
                                <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                                {o}
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </motion.ul>
    </div>
  );
}
