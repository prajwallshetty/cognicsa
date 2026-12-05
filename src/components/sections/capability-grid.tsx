import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Reveal } from "@/components/motion/reveal";
import { SpotlightCard } from "@/components/motion/spotlight-card";

// 6-item bento rhythm on a 6-column grid: 4+2 / 2+4 / 3+3.
const BENTO = [4, 2, 2, 4, 3, 3];
const SPAN_CLASS: Record<number, string> = { 2: "lg:col-span-2", 3: "lg:col-span-3", 4: "lg:col-span-4" };

type Item = { title: string; description: string; href: string; icon: LucideIcon };

/** Bento-style capability grid with spotlight hover. Six items form a 4+2 / 2+4 / 3+3 bento on desktop. */
export function CapabilityGrid({ items, bento = true }: { items: Item[]; bento?: boolean }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6 lg:gap-5">
      {items.map((item, i) => {
        const span = bento && items.length === 6 ? BENTO[i] : 2;
        const wide = span > 2;
        return (
          <Reveal as="li" key={item.title} delay={(i % 3) * 0.08} className={SPAN_CLASS[span]}>
            <SpotlightCard className="h-full rounded-[var(--radius-lg)]">
              <Link
                href={item.href}
                className="group relative flex h-full flex-col overflow-hidden rounded-[var(--radius-lg)] border border-line bg-white/70 p-7 transition-[border-color,box-shadow] duration-500 hover:border-royal/30 hover:shadow-lift lg:p-8"
              >
                <div className="flex items-start justify-between">
                  <span className="relative flex size-12 items-center justify-center rounded-[var(--radius-md)] bg-royal-soft text-royal ring-1 ring-royal/10 transition-colors duration-500 group-hover:bg-royal group-hover:text-white">
                    <item.icon className="size-[1.375rem]" strokeWidth={1.6} aria-hidden />
                  </span>
                  <span className="font-mono text-xs text-subtle">{String(i + 1).padStart(2, "0")}</span>
                </div>
                <h3 className={cn("mt-8 font-display font-semibold tracking-tight", wide ? "text-2xl" : "text-xl")}>{item.title}</h3>
                <p className="mt-3 leading-relaxed text-muted">{item.description}</p>
                <span className="mt-auto inline-flex items-center gap-1.5 pt-7 text-sm font-semibold text-royal">
                  Learn more
                  <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
                </span>
                {wide && (
                  <div aria-hidden className="bg-grid mask-radial pointer-events-none absolute -right-10 -bottom-10 h-48 w-64 opacity-70" />
                )}
              </Link>
            </SpotlightCard>
          </Reveal>
        );
      })}
    </ul>
  );
}
