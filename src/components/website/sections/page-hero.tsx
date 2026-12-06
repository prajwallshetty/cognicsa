import { Breadcrumbs, type Crumb } from "@/components/sections/breadcrumbs";
import { cn } from "@/lib/utils";

/** Interior page header: breadcrumb, one H1 and an intro. */
export function PageHero({ crumbs, eyebrow, title, lead, children, className }: { crumbs: Crumb[]; eyebrow?: string; title: string; lead?: React.ReactNode; children?: React.ReactNode; className?: string }) {
  return (
    <section className={cn("relative isolate overflow-hidden border-b border-line bg-mist", className)}>
      <div aria-hidden className="bg-grid mask-radial absolute inset-0 -z-10 opacity-60" />
      <div className="container-x py-10 sm:py-14 lg:py-20">
        <Breadcrumbs items={crumbs} />
        {eyebrow && <p className="eyebrow mt-8">{eyebrow}</p>}
        <h1 className="mt-4 max-w-4xl font-display text-[2.125rem] leading-[1.08] font-semibold tracking-[-0.03em] sm:text-5xl lg:text-[3.5rem]">{title}</h1>
        {lead && <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted">{lead}</p>}
        {children && <div className="mt-8 flex flex-wrap gap-3">{children}</div>}
      </div>
    </section>
  );
}
