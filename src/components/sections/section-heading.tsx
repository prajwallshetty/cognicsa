import { cn } from "@/lib/utils";
import { TextReveal } from "@/components/motion/text-reveal";
import { Reveal } from "@/components/motion/reveal";

type Props = {
  eyebrow?: string;
  title: string;
  description?: React.ReactNode;
  align?: "left" | "center";
  tone?: "light" | "dark";
  as?: "h1" | "h2";
  className?: string;
  children?: React.ReactNode;
};

export function SectionHeading({ eyebrow, title, description, align = "left", tone = "light", as = "h2", className, children }: Props) {
  return (
    <div className={cn("max-w-3xl", align === "center" && "mx-auto text-center", className)}>
      {eyebrow && (
        <Reveal y={10}>
          <p className={cn("eyebrow flex items-center gap-3", align === "center" && "justify-center", tone === "dark" && "text-sky")}>
            <span aria-hidden className={cn("h-px w-6", tone === "dark" ? "bg-sky/60" : "bg-royal/60")} />
            {eyebrow}
          </p>
        </Reveal>
      )}
      <TextReveal
        as={as}
        text={title}
        className={cn(
          "mt-5 font-display text-[2.125rem] leading-[1.08] font-semibold tracking-[-0.03em] sm:text-5xl lg:text-[3.5rem]",
          tone === "dark" && "text-white",
        )}
      />
      {description && (
        <Reveal delay={0.15}>
          <p className={cn("mt-6 text-lg leading-relaxed", tone === "dark" ? "text-white/65" : "text-muted")}>{description}</p>
        </Reveal>
      )}
      {children}
    </div>
  );
}
