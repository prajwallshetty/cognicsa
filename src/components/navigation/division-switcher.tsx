import Link from "next/link";
import { Cpu, FlaskConical, GraduationCap, type LucideIcon } from "lucide-react";
import { divisions, type DivisionKey } from "@/lib/site";
import { cn } from "@/lib/utils";

export const divisionIcons: Record<DivisionKey, LucideIcon> = {
  technologies: Cpu,
  academy: GraduationCap,
  innovations: FlaskConical,
};

/**
 * Segmented links between the three divisions. Real links, not tabs: every division keeps its own
 * indexable URL, and the current one is marked for screen readers and visually.
 */
export function DivisionSwitcher({ active, className }: { active?: DivisionKey; className?: string }) {
  return (
    <ul className={cn("grid grid-cols-3 gap-1 rounded-full border border-line bg-mist p-1", className)}>
      {divisions.map((d) => {
        const Icon = divisionIcons[d.key];
        const on = d.key === active;
        return (
          <li key={d.key}>
            <Link
              href={d.href}
              aria-current={on ? "page" : undefined}
              className={cn(
                "flex h-10 items-center justify-center gap-2 rounded-full px-3 text-sm font-semibold whitespace-nowrap transition-[background-color,color,box-shadow] duration-300 sm:px-5",
                on ? "bg-white text-cobalt shadow-soft ring-1 ring-line" : "text-muted hover:bg-white/70 hover:text-navy-900",
              )}
            >
              <Icon className="hidden size-4 shrink-0 sm:block" strokeWidth={1.9} aria-hidden />
              {d.short}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Slim bar at the top of every division page for switching to another division. */
export function DivisionBar({ active }: { active: DivisionKey }) {
  return (
    <nav aria-label="Cognicsa divisions" className="relative z-10 border-b border-line bg-white">
      <div className="container-x flex items-center justify-between gap-6 py-2.5">
        <p className="hidden font-mono text-[0.6875rem] tracking-[0.14em] text-subtle uppercase md:block">Explore Cognicsa</p>
        <DivisionSwitcher active={active} className="w-full md:w-auto" />
      </div>
    </nav>
  );
}
