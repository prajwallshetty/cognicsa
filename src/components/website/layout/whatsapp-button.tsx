"use client";

import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { track } from "@/lib/academy/analytics";
import { cn } from "@/lib/utils";

/** Inline WhatsApp enquiry link. `href` is built server-side with whatsappLink(). */
export function WhatsAppLink({ href, source, className, children }: { href: string; source: string; className?: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => track("whatsapp_click", { source })}
      className={cn("inline-flex items-center justify-center gap-2 rounded-full bg-[#128c4a] px-6 py-3 font-medium text-white transition-colors hover:bg-[#0f7a40]", className)}
    >
      <MessageCircle className="size-4" aria-hidden />
      {children}
    </a>
  );
}

/**
 * Floating action button. With a configured WhatsApp number it opens a chat
 * with a prefilled message; without one it links to the admissions page.
 */
export function FloatingWhatsApp({ href }: { href: string | null }) {
  const cls =
    "fixed right-4 bottom-4 z-50 inline-flex h-14 items-center gap-2 rounded-full bg-[#128c4a] px-5 font-medium text-white shadow-[0_12px_32px_-8px_rgb(18_140_74/0.6)] transition hover:bg-[#0f7a40] sm:right-6 sm:bottom-6";
  if (!href) {
    return (
      <Link href="/admissions#counselling" className={cls} onClick={() => track("counselling_request", { source: "floating_button" })}>
        <MessageCircle className="size-5" aria-hidden /> <span className="max-sm:sr-only">Enquire now</span>
      </Link>
    );
  }
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cls} onClick={() => track("whatsapp_click", { source: "floating_button" })}>
      <MessageCircle className="size-5" aria-hidden /> <span className="max-sm:sr-only">Chat on WhatsApp</span>
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}
