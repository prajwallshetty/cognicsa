"use client";

import { usePathname } from "next/navigation";
import { contextForPath, whatsappHref } from "@/lib/whatsapp";
import { WhatsAppIcon, trackWhatsApp } from "./whatsapp-cta";

/** Bottom-right WhatsApp button on every public page, pre-filled for the division the visitor is viewing. */
export function WhatsAppFloatingButton() {
  const context = contextForPath(usePathname());
  const href = whatsappHref(context);
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => trackWhatsApp(context, "floating_button")}
      aria-label="Chat with Cognicsa on WhatsApp (opens in a new tab)"
      className="group fixed right-4 bottom-4 z-40 flex h-14 items-center gap-0 rounded-full bg-[#1a8d47] pr-4 pl-4 text-white shadow-[0_14px_30px_-12px_rgb(16_27_53/0.55)] transition-[transform,background-color,gap] duration-300 ease-[var(--ease-out-expo)] hover:-translate-y-0.5 hover:gap-2.5 hover:bg-[#157a3c] focus-visible:gap-2.5 sm:right-6 sm:bottom-6"
    >
      <WhatsAppIcon className="size-6 shrink-0" />
      <span className="max-w-0 overflow-hidden text-sm font-semibold whitespace-nowrap transition-[max-width] duration-300 ease-[var(--ease-out-expo)] group-hover:max-w-40 group-focus-visible:max-w-40">
        Chat on WhatsApp
      </span>
    </a>
  );
}
