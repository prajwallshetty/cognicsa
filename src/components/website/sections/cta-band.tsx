import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/website/ui/button";
import { WhatsAppLink } from "@/components/website/layout/whatsapp-button";
import { whatsappLink } from "@/lib/academy/site";

export function CtaBand({
  title = "Ready to start learning AI in Bengaluru?",
  text = "Talk to our counsellors about the right programme for your background and goals. We will share current fees and batch details in writing.",
  wa = "Hi Cognicsa Academy, I'd like counselling about your AI courses.",
  source = "cta_band",
}: { title?: string; text?: string; wa?: string; source?: string }) {
  const href = whatsappLink(wa);
  return (
    <section className="container-x py-16 lg:py-24">
      <div className="relative isolate overflow-hidden rounded-[var(--radius-xl)] bg-navy-900 px-6 py-14 text-center sm:px-12 lg:py-20">
        <div aria-hidden className="bg-grid-dark mask-radial absolute inset-0 -z-10" />
        <div aria-hidden className="absolute -bottom-40 left-1/2 -z-10 h-80 w-[48rem] -translate-x-1/2 rounded-full bg-royal/40 blur-[100px]" />
        <h2 className="mx-auto max-w-3xl font-display text-[2rem] leading-[1.1] font-semibold tracking-[-0.03em] text-white sm:text-5xl">{title}</h2>
        <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed text-white/65">{text}</p>
        <div className="mt-9 flex flex-wrap justify-center gap-3">
          <Button asChild variant="light" size="lg">
            <Link href="/admissions#apply">Apply / Enquire <ArrowRight className="transition-transform group-hover/btn:translate-x-0.5" /></Link>
          </Button>
          {href && <WhatsAppLink href={href} source={source} className="h-13">Chat on WhatsApp</WhatsAppLink>}
        </div>
      </div>
    </section>
  );
}
