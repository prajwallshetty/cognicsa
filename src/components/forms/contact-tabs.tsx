"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Briefcase, GraduationCap, Handshake } from "lucide-react";
import { cn } from "@/lib/utils";
import type { EnquiryKind } from "@/lib/enquiry/schemas";
import { EnquiryForm } from "./enquiry-form";

const tabs: { kind: EnquiryKind; label: string; hint: string; icon: typeof Briefcase }[] = [
  { kind: "general", label: "General & projects", hint: "Technology projects and general questions", icon: Briefcase },
  { kind: "academy", label: "Academy", hint: "Programmes, counselling and admissions", icon: GraduationCap },
  { kind: "partnership", label: "Innovation partnership", hint: "Product, research and technology partnerships", icon: Handshake },
];

function isKind(v: string | null): v is EnquiryKind {
  return v === "general" || v === "academy" || v === "partnership";
}

export function ContactTabs() {
  const params = useSearchParams();
  const initial = params.get("type");
  const [kind, setKind] = useState<EnquiryKind>(isKind(initial) ? initial : "general");
  return <TabsView kind={kind} onChange={setKind} />;
}

/** Static fallback rendered before search params are known. */
export function ContactTabsFallback() {
  const [kind, setKind] = useState<EnquiryKind>("general");
  return <TabsView kind={kind} onChange={setKind} />;
}

function TabsView({ kind, onChange }: { kind: EnquiryKind; onChange: (k: EnquiryKind) => void }) {
  function onKey(e: React.KeyboardEvent, i: number) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const next = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
    onChange(next.kind);
    document.getElementById(`tab-${next.kind}`)?.focus();
  }
  return (
    <div>
      <div role="tablist" aria-label="Enquiry type" className="grid gap-2 sm:grid-cols-3">
        {tabs.map((t, i) => {
          const active = t.kind === kind;
          return (
            <button
              key={t.kind}
              id={`tab-${t.kind}`}
              role="tab"
              type="button"
              aria-selected={active}
              aria-controls={`panel-${t.kind}`}
              tabIndex={active ? 0 : -1}
              onClick={() => onChange(t.kind)}
              onKeyDown={(e) => onKey(e, i)}
              className={cn(
                "flex items-start gap-3 rounded-[var(--radius-md)] border p-4 text-left transition-[border-color,background-color,box-shadow]",
                active ? "border-royal bg-royal-soft/60 shadow-[0_0_0_3px_rgb(49_91_219/0.12)]" : "border-line bg-white hover:border-line-strong",
              )}
            >
              <t.icon className={cn("mt-0.5 size-5 shrink-0", active ? "text-royal" : "text-subtle")} aria-hidden />
              <span>
                <span className="block text-sm font-semibold text-navy-900">{t.label}</span>
                <span className="mt-0.5 block text-xs leading-snug text-muted">{t.hint}</span>
              </span>
            </button>
          );
        })}
      </div>
      <div id={`panel-${kind}`} role="tabpanel" aria-labelledby={`tab-${kind}`} className="mt-10">
        <EnquiryForm key={kind} kind={kind} />
      </div>
    </div>
  );
}
