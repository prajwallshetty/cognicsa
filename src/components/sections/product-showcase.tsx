import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { products, type ProductStage } from "@/lib/content/innovations";
import { cn } from "@/lib/utils";
import { Reveal } from "@/components/motion/reveal";

const stages: { stage: ProductStage; note: string }[] = [
  { stage: "Research", note: "Exploring the problem and the technology" },
  { stage: "Prototype", note: "Working proofs of concept" },
  { stage: "Pilot", note: "In use with early partners" },
  { stage: "Available", note: "Released and supported" },
];

const stageTone: Record<ProductStage, string> = {
  Research: "bg-cloud text-muted",
  Prototype: "bg-royal-soft text-royal",
  Pilot: "bg-sky-soft text-[#0369a1]",
  Available: "bg-[#e7f6ef] text-success",
};

/**
 * Scalable product showcase. Renders entries from `products` in
 * lib/content/innovations.ts; until products are published it shows the
 * pipeline framework and an invitation to collaborate.
 */
export function ProductShowcase({ compact = false }: { compact?: boolean }) {
  return (
    <Reveal>
      <div className="overflow-hidden rounded-[var(--radius-xl)] border border-line bg-white">
        <div className="flex flex-col gap-4 border-b border-line px-6 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <div>
            <p className="eyebrow">Product showcase</p>
            <h3 className="mt-2 font-display text-xl font-semibold sm:text-2xl">From research to released product</h3>
          </div>
          <ol className="flex flex-wrap gap-2" aria-label="Product stages">
            {stages.map((s, i) => (
              <li key={s.stage} className={cn("flex items-center gap-2 rounded-full px-3 py-1 font-mono text-[0.6875rem] tracking-wider uppercase", stageTone[s.stage])}>
                <span aria-hidden>{String(i + 1).padStart(2, "0")}</span>
                {s.stage}
              </li>
            ))}
          </ol>
        </div>

        {products.length > 0 ? (
          <ul className="grid gap-px bg-line sm:grid-cols-2 lg:grid-cols-3">
            {products.map((p) => {
              const inner = (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted">{p.category}</span>
                    <span className={cn("rounded-full px-2.5 py-0.5 font-mono text-[0.6875rem] uppercase", stageTone[p.stage])}>{p.stage}</span>
                  </div>
                  <h4 className="mt-6 font-display text-xl font-semibold">{p.name}</h4>
                  <p className="mt-2 leading-relaxed text-muted">{p.summary}</p>
                  {p.href && (
                    <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-royal">
                      View product <ArrowUpRight className="size-4" aria-hidden />
                    </span>
                  )}
                </>
              );
              return (
                <li key={p.name} className="bg-white">
                  {p.href ? (
                    <Link href={p.href} className="block h-full p-7 transition-colors hover:bg-mist">
                      {inner}
                    </Link>
                  ) : (
                    <div className="h-full p-7">{inner}</div>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <div className={cn("grid gap-px bg-line", compact ? "lg:grid-cols-[1fr_1.2fr]" : "lg:grid-cols-[1fr_1.4fr]")}>
            <ol className="grid grid-cols-2 gap-px bg-line">
              {stages.map((s, i) => (
                <li key={s.stage} className="relative bg-mist p-6">
                  <span className="font-mono text-xs text-subtle">{String(i + 1).padStart(2, "0")}</span>
                  <p className="mt-6 font-display font-semibold text-navy-900">{s.stage}</p>
                  <p className="mt-1 text-sm text-muted">{s.note}</p>
                  <span
                    aria-hidden
                    className="absolute top-6 right-6 h-1.5 w-10 rounded-full bg-gradient-to-r from-cobalt to-sky"
                    style={{ opacity: 0.25 + i * 0.25 }}
                  />
                </li>
              ))}
            </ol>
            <div className="flex flex-col justify-center bg-white p-7 sm:p-10">
              <p className="text-lg leading-relaxed text-ink">
                Products developed by Cognicsa Innovations are published here as they move into pilot and release — each with its stage
                shown openly.
              </p>
              <p className="mt-4 leading-relaxed text-muted">
                Have a problem that could become a product, or want to co-develop with us? Early partners help shape what we build.
              </p>
              <Link href="/contact?type=partnership" className="group mt-7 inline-flex items-center gap-2 font-semibold text-royal hover:text-cobalt">
                Partner With Us
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden />
              </Link>
            </div>
          </div>
        )}
      </div>
    </Reveal>
  );
}
