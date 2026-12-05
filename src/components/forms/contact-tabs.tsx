"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Cpu, FlaskConical, GraduationCap, MessageSquare } from "lucide-react";
import { cn } from "@/lib/utils";
import type { EnquiryKind } from "@/lib/enquiry/schemas";
import type { DivisionKey } from "@/lib/site";
import { whatsappHref, type WhatsAppContext } from "@/lib/whatsapp";
import { WhatsAppCta } from "@/components/whatsapp/whatsapp-cta";
import { EnquiryForm } from "./enquiry-form";

type Option = {
  key: "general" | DivisionKey;
  kind: EnquiryKind;
  label: string;
  hint: string;
  icon: typeof Cpu;
  whatsapp: WhatsAppContext;
  submit: string;
  defaults?: Record<string, string>;
};

const options: Option[] = [
  { key: "general", kind: "general", label: "General", hint: "Questions about Cognicsa", icon: MessageSquare, whatsapp: "general", submit: "Send enquiry" },
  {
    key: "technologies",
    kind: "general",
    label: "Technologies",
    hint: "Projects, consulting and engineering",
    icon: Cpu,
    whatsapp: "technologies",
    submit: "Discuss your project",
    defaults: { enquiryType: "Technology project" },
  },
  { key: "academy", kind: "academy", label: "Academy", hint: "Courses, counselling and admissions", icon: GraduationCap, whatsapp: "academy", submit: "Request counselling" },
  { key: "innovations", kind: "partnership", label: "Innovations", hint: "Product and research partnerships", icon: FlaskConical, whatsapp: "innovations", submit: "Submit partnership enquiry" },
];

/** ?type= accepts a division or one of the older form names, so existing links keep working. */
const aliases: Record<string, Option["key"]> = { general: "general", technologies: "technologies", academy: "academy", innovations: "innovations", partnership: "innovations" };

export function ContactTabs() {
  const initial = aliases[useSearchParams().get("type") ?? ""] ?? "general";
  const [key, setKey] = useState<Option["key"]>(initial);
  return <DivisionEnquirySelector value={key} onChange={setKey} />;
}

/** Static fallback rendered before search params are known. */
export function ContactTabsFallback() {
  const [key, setKey] = useState<Option["key"]>("general");
  return <DivisionEnquirySelector value={key} onChange={setKey} />;
}

/**
 * Choose who to contact. The choice swaps the form, its submit label and the WhatsApp message,
 * and is kept in the URL so the page can be shared or reloaded on the same choice.
 */
export function DivisionEnquirySelector({ value, onChange }: { value: Option["key"]; onChange: (k: Option["key"]) => void }) {
  const current = options.find((o) => o.key === value)!;

  function choose(k: Option["key"]) {
    onChange(k);
    const url = new URL(window.location.href);
    url.searchParams.set("type", k);
    window.history.replaceState(null, "", url);
  }

  function onKey(e: React.KeyboardEvent, i: number) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const next = options[(i + (e.key === "ArrowRight" ? 1 : options.length - 1)) % options.length];
    choose(next.key);
    document.getElementById(`tab-${next.key}`)?.focus();
  }

  return (
    <div>
      <p id="enquiry-type-label" className="font-display text-lg font-semibold text-navy-900">
        Who would you like to contact?
      </p>
      <div role="tablist" aria-labelledby="enquiry-type-label" className="mt-4 grid grid-cols-2 gap-2 xl:grid-cols-4">
        {options.map((o, i) => {
          const active = o.key === value;
          return (
            <button
              key={o.key}
              id={`tab-${o.key}`}
              role="tab"
              type="button"
              aria-selected={active}
              aria-controls="enquiry-panel"
              tabIndex={active ? 0 : -1}
              onClick={() => choose(o.key)}
              onKeyDown={(e) => onKey(e, i)}
              className={cn(
                "flex items-start gap-3 rounded-[var(--radius-md)] border p-4 text-left transition-[border-color,background-color,box-shadow]",
                active ? "border-royal bg-royal-soft/60 shadow-[0_0_0_3px_rgb(49_91_219/0.12)]" : "border-line bg-white hover:border-line-strong",
              )}
            >
              <o.icon className={cn("mt-0.5 size-5 shrink-0", active ? "text-royal" : "text-subtle")} aria-hidden />
              <span>
                <span className="block text-sm font-semibold text-navy-900">{o.label}</span>
                <span className="mt-0.5 block text-xs leading-snug text-muted">{o.hint}</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Shown only once a WhatsApp number is configured. */}
      {whatsappHref(current.whatsapp) && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] bg-mist px-4 py-3">
          <span className="text-sm text-muted">Prefer to chat? The message is pre-filled for the {current.key === "general" ? "Cognicsa" : current.label} team.</span>
          <WhatsAppCta context={current.whatsapp} label="Chat on WhatsApp" placement="contact_selector" size="md" />
        </div>
      )}

      <div id="enquiry-panel" role="tabpanel" aria-labelledby={`tab-${current.key}`} className="mt-10">
        <EnquiryForm key={current.key} kind={current.kind} division={current.key} defaults={current.defaults} submitLabel={current.submit} />
      </div>
    </div>
  );
}
