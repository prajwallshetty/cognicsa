"use client";

import { Button, type ButtonProps } from "@/components/ui/button";
import { track, trackDivisionEnquiry } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { whatsappDivision, whatsappHref, type WhatsAppContext } from "@/lib/whatsapp";

/** Speech bubble with a handset: reads as WhatsApp without reproducing the trademark. */
export function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M3.5 20.5l1.3-4.3A8.5 8.5 0 1 1 8 19.4z" />
      <path d="M9 8.4c.2-.5.5-.6.9-.6h.4c.2 0 .4.1.5.4l.6 1.5c.1.2 0 .5-.1.6l-.5.6c-.1.1-.1.3 0 .5.6 1.1 1.4 1.9 2.5 2.5.2.1.4.1.5 0l.6-.5c.2-.1.4-.2.6-.1l1.5.6c.3.1.4.3.4.5v.4c0 .4-.2.7-.6.9-.6.3-1.4.4-2.2.1-2.3-.8-4.1-2.6-4.9-4.9-.3-.8-.2-1.6.1-2.2z" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function trackWhatsApp(context: WhatsAppContext, placement: string) {
  const division = whatsappDivision[context];
  track("whatsapp_click", { division, page_context: context, placement });
  trackDivisionEnquiry(division, "whatsapp");
}

type Props = {
  context: WhatsAppContext;
  label: string;
  /** Where on the page the button sits, for analytics (e.g. "hero", "enquiry_aside"). */
  placement: string;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  className?: string;
};

/** A WhatsApp button that opens the right pre-filled chat. Renders nothing until a number is configured. */
export function WhatsAppCta({ context, label, placement, variant = "secondary", size = "lg", className }: Props) {
  const href = whatsappHref(context);
  if (!href) return null;
  return (
    <Button asChild variant={variant} size={size} className={className}>
      <a href={href} target="_blank" rel="noopener noreferrer" onClick={() => trackWhatsApp(context, placement)}>
        <WhatsAppIcon className={cn(variant === "secondary" || variant === "light" ? "text-[#1a8d47]" : undefined)} />
        {label}
        <span className="sr-only">{/whatsapp/i.test(label) ? " (opens in a new tab)" : " on WhatsApp (opens in a new tab)"}</span>
      </a>
    </Button>
  );
}

/** "Prefer WhatsApp?" block for the side of enquiry forms. */
export function WhatsAppAside({ context, label, text }: { context: WhatsAppContext; label: string; text?: string }) {
  if (!whatsappHref(context)) return null;
  return (
    <div className="mt-10 rounded-[var(--radius-lg)] border border-line bg-white p-6">
      <p className="font-display text-lg font-semibold text-navy-900">Prefer WhatsApp?</p>
      <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-muted">{text ?? "Message the team directly. Your first message is pre-filled, so you can edit it and send."}</p>
      <WhatsAppCta context={context} label={label} placement="enquiry_aside" size="md" className="mt-5" />
    </div>
  );
}
