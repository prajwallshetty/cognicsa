import { Reveal } from "@/components/motion/reveal";

type Step = { step: string; title: string; description: string };

/** Horizontal process visualisation for dark sections. Stacks vertically on mobile. */
export function ProcessSteps({ steps }: { steps: Step[] }) {
  return (
    <div className="relative">
      <div aria-hidden className="absolute top-[1.375rem] right-0 left-0 hidden h-px bg-gradient-to-r from-sky/0 via-sky/50 to-sky/0 lg:block" />
      <ol className="relative grid gap-0 md:grid-cols-2 lg:grid-cols-4">
      {steps.map((s, i) => (
        <Reveal as="li" key={s.step} delay={i * 0.12} className="relative border-l border-white/10 pb-10 pl-6 md:pr-6 lg:border-l-0 lg:pb-0 lg:pl-0">
          <span className="relative z-10 flex size-11 items-center justify-center rounded-full border border-sky/40 bg-navy-900 font-mono text-sm text-sky shadow-[0_0_0_6px_var(--color-navy-900)]">
            {s.step}
          </span>
          <h3 className="mt-7 font-display text-2xl font-semibold tracking-tight text-white">{s.title}</h3>
          <p className="mt-3 max-w-xs leading-relaxed text-white/60">{s.description}</p>
        </Reveal>
      ))}
      </ol>
    </div>
  );
}
