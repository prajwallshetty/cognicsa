import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/motion/reveal";
import { TextReveal } from "@/components/motion/text-reveal";
import { WhatsAppCta } from "@/components/whatsapp/whatsapp-cta";
import type { WhatsAppContext } from "@/lib/whatsapp";

type Props = {
  title?: string;
  text?: string;
  primary?: { label: string; href: string };
  secondary?: { label: string; href: string };
  /** Adds a WhatsApp button with the matching pre-filled message (shown only when a number is configured). */
  whatsapp?: { context: WhatsAppContext; label: string };
};

export function CtaBand({
  title = "Have a Challenge Worth Solving?",
  text = "Let's explore how technology, engineering and intelligent systems can help move your ideas forward.",
  primary = { label: "Start a Conversation", href: "/company/contact" },
  secondary,
  whatsapp,
}: Props) {
  return (
    <section className="container-x py-20 lg:py-28">
      <div className="relative isolate overflow-hidden rounded-[var(--radius-xl)] bg-navy-900 px-6 py-16 text-center sm:px-12 lg:py-24">
        <div aria-hidden className="bg-grid-dark mask-radial absolute inset-0 -z-10" />
        <TextReveal
          text={title}
          className="mx-auto max-w-3xl font-display text-[2.125rem] leading-[1.08] font-semibold tracking-[-0.03em] text-white sm:text-5xl lg:text-6xl"
        />
        <Reveal delay={0.15}>
          <p className="mx-auto mt-6 max-w-xl text-lg leading-relaxed text-white/65">{text}</p>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <Button asChild variant="light" size="lg">
              <Link href={primary.href}>
                {primary.label}
                <ArrowRight className="transition-transform group-hover/btn:translate-x-0.5" />
              </Link>
            </Button>
            {whatsapp && <WhatsAppCta context={whatsapp.context} label={whatsapp.label} placement="cta_band" variant="outlineLight" />}
            {secondary && (
              <Button asChild variant="outlineLight" size="lg">
                <Link href={secondary.href}>{secondary.label}</Link>
              </Button>
            )}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
