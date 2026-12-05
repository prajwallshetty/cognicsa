import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Reveal } from "@/components/motion/reveal";
import { AcademyArt, InnovationsArt, TechnologiesArt } from "@/components/visuals/division-art";

const cards = [
  {
    index: "01",
    name: "Cognicsa Technologies",
    line: "Engineering intelligent solutions.",
    description: "Building software, AI systems, embedded solutions and intelligent automation for modern businesses.",
    cta: "Explore Technologies",
    href: "/technologies",
    Art: TechnologiesArt,
    panel: "bg-navy-900",
    hover: "",
  },
  {
    index: "02",
    name: "Cognicsa Academy",
    line: "Developing tomorrow's technology professionals.",
    description: "Practical technology education, professional finishing programmes and industry-oriented training.",
    cta: "Explore Academy",
    href: "/academy",
    Art: AcademyArt,
    panel: "bg-[linear-gradient(160deg,#eaf0ff,#e6f4ff_60%,#f5f7fa)]",
    hover: "",
  },
  {
    index: "03",
    name: "Cognicsa Innovations",
    line: "Creating what comes next.",
    description: "Exploring ideas, developing products and engineering intelligent technology solutions.",
    cta: "Explore Innovations",
    href: "/innovations",
    Art: InnovationsArt,
    panel: "bg-[linear-gradient(150deg,#315bdb,#0b2fb0_55%,#101b35)]",
    hover: "hover:[--explode-0:6px] hover:[--explode-2:-10px] focus-visible:[--explode-0:6px] focus-visible:[--explode-2:-10px]",
  },
];

export function DivisionCards() {
  return (
    <ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-3 lg:gap-6">
      {cards.map((c, i) => (
        <Reveal as="li" key={c.href} delay={i * 0.1} className={cn(i === 2 && "md:col-span-2 lg:col-span-1")}>
          <Link
            href={c.href}
            className={cn(
              "group flex h-full flex-col overflow-hidden rounded-[var(--radius-xl)] border border-line bg-white shadow-soft transition-[transform,box-shadow,border-color] duration-500 ease-[var(--ease-out-expo)] hover:-translate-y-1.5 hover:border-line-strong hover:shadow-lift",
              c.hover,
            )}
          >
            <div className={cn("relative overflow-hidden", c.panel)}>
              <span
                className={cn(
                  "absolute top-5 left-6 font-mono text-xs tracking-[0.14em]",
                  i === 1 ? "text-royal" : "text-white/60",
                )}
              >
                {c.index}
              </span>
              <c.Art className="aspect-[400/260] w-full transition-transform duration-700 ease-[var(--ease-out-expo)] group-hover:scale-[1.04]" />
            </div>
            <div className="flex flex-1 flex-col p-7 lg:p-8">
              <p className="eyebrow">{c.name}</p>
              <h3 className="mt-4 font-display text-2xl leading-tight font-semibold tracking-tight lg:text-[1.75rem]">{c.line}</h3>
              <p className="mt-4 leading-relaxed text-muted">{c.description}</p>
              <span className="mt-auto inline-flex items-center gap-2 pt-8 text-[0.9375rem] font-semibold text-navy-900">
                {c.cta}
                <span className="flex size-8 items-center justify-center rounded-full border border-line transition-[background-color,border-color,color,transform] duration-300 group-hover:rotate-45 group-hover:border-royal group-hover:bg-royal group-hover:text-white">
                  <ArrowUpRight className="size-4" aria-hidden />
                </span>
              </span>
            </div>
          </Link>
        </Reveal>
      ))}
    </ul>
  );
}
