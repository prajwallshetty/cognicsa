import { cn } from "@/lib/utils";
import { CssWordReveal } from "@/components/motion/css-word-reveal";
import { Breadcrumbs, type Crumb } from "./breadcrumbs";

type Props = {
  crumbs: Crumb[];
  eyebrow: string;
  title: string;
  intro: string;
  actions?: React.ReactNode;
  visual?: React.ReactNode;
  tone?: "light" | "dark";
  highlight?: string[];
};

/** Shared hero for division and detail pages. */
export function PageHero({ crumbs, eyebrow, title, intro, actions, visual, tone = "light", highlight }: Props) {
  const dark = tone === "dark";
  return (
    <section className={cn("relative -mt-[4.5rem] overflow-hidden pt-[4.5rem]", dark ? "bg-navy-950 text-white" : "bg-mist")}>
      <div aria-hidden className={cn("absolute inset-0 mask-radial", dark ? "bg-grid-dark" : "bg-grid")} />
      <div
        aria-hidden
        className={cn(
          "absolute -top-32 right-[-10%] h-[36rem] w-[36rem] rounded-full blur-[120px]",
          dark ? "bg-royal/30" : "bg-electric/15",
        )}
      />
      <div className="container-x relative grid items-center gap-12 pt-14 pb-20 lg:grid-cols-12 lg:gap-10 lg:pt-20 lg:pb-28">
        <div className={cn(visual ? "lg:col-span-7" : "lg:col-span-10")}>
          <div className="animate-fade-up">
            <Breadcrumbs items={crumbs} tone={tone} />
          </div>
          <p className={cn("eyebrow mt-10 animate-fade-up", dark && "text-sky")} style={{ animationDelay: "0.05s" }}>
            {eyebrow}
          </p>
          <CssWordReveal
            text={title}
            highlight={highlight}
            delay={0.1}
            className={cn(
              "mt-5 font-display text-[2.5rem] leading-[1.04] font-semibold tracking-[-0.035em] sm:text-6xl lg:text-[4.25rem]",
              dark && "text-white",
            )}
          />
          <p
            className={cn("mt-7 max-w-2xl animate-fade-up text-lg leading-relaxed sm:text-xl", dark ? "text-white/65" : "text-muted")}
            style={{ animationDelay: "0.35s" }}
          >
            {intro}
          </p>
          {actions && (
            <div className="mt-10 flex animate-fade-up flex-wrap gap-3" style={{ animationDelay: "0.45s" }}>
              {actions}
            </div>
          )}
        </div>
        {visual && (
          <div className="animate-fade-up lg:col-span-5" style={{ animationDelay: "0.3s" }}>
            {visual}
          </div>
        )}
      </div>
    </section>
  );
}
