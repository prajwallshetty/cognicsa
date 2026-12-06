"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { AlertCircle, ArrowRight, CheckCircle2, Loader2 } from "lucide-react";
import { submitEnquiry } from "@/lib/academy/enquiry/actions";
import {
  batchOptions,
  courseOptions,
  graduationYears,
  qualificationOptions,
  validateEnquiry,
  type EnquiryKind,
  type FormState,
} from "@/lib/academy/enquiry/schemas";
import { track } from "@/lib/academy/analytics";
import { Button } from "@/components/website/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

type Field = {
  name: string;
  label: string;
  type: "text" | "email" | "tel" | "select" | "textarea";
  required?: boolean;
  options?: readonly string[];
  autoComplete?: string;
  placeholder?: string;
  full?: boolean;
};

const fields: Record<EnquiryKind, Field[]> = {
  admissions: [
    { name: "name", label: "Full name", type: "text", required: true, autoComplete: "name" },
    { name: "phone", label: "Phone (WhatsApp preferred)", type: "tel", required: true, autoComplete: "tel" },
    { name: "email", label: "Email", type: "email", required: true, autoComplete: "email", full: true },
    { name: "college", label: "College / organisation", type: "text", required: true, autoComplete: "organization" },
    { name: "qualification", label: "Qualification", type: "select", required: true, options: qualificationOptions },
    { name: "graduationYear", label: "Graduation year", type: "select", required: true, options: graduationYears },
    { name: "course", label: "Course interest", type: "select", required: true, options: courseOptions },
    { name: "batch", label: "Preferred batch", type: "select", required: true, options: batchOptions, full: true },
  ],
  counselling: [
    { name: "name", label: "Name", type: "text", required: true, autoComplete: "name" },
    { name: "phone", label: "Phone", type: "tel", required: true, autoComplete: "tel" },
    { name: "course", label: "Course interest", type: "select", required: true, options: courseOptions, full: true },
  ],
  workshop: [
    { name: "name", label: "Name", type: "text", required: true, autoComplete: "name" },
    { name: "college", label: "College / institution", type: "text", required: true, autoComplete: "organization" },
    { name: "email", label: "Email", type: "email", required: true, autoComplete: "email" },
    { name: "phone", label: "Phone", type: "tel", required: true, autoComplete: "tel" },
    { name: "message", label: "Group size, topic and preferred dates", type: "textarea", required: true, full: true },
  ],
};

const submitLabels: Record<EnquiryKind, string> = {
  admissions: "Submit admission enquiry",
  counselling: "Request a counselling call",
  workshop: "Send workshop enquiry",
};

const trackEvents = { admissions: "generate_lead", counselling: "counselling_request", workshop: "workshop_enquiry" } as const;

const initial: FormState = { status: "idle" };

export function EnquiryForm({ kind, defaults, source }: { kind: EnquiryKind; defaults?: Record<string, string>; source?: string }) {
  const [state, formAction, pending] = useActionState(submitEnquiry.bind(null, kind), initial);
  const [clientErrors, setClientErrors] = useState<Record<string, string[] | undefined>>({});
  const timeRef = useRef<HTMLInputElement>(null);
  const statusRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const pageRef = useRef<HTMLInputElement>(null);
  const refRef = useRef<HTMLInputElement>(null);
  const utmRef = useRef<HTMLInputElement>(null);

  // Time-trap value is set after mount (also keeps prerendering deterministic).
  const startRef = useRef(0);
  useEffect(() => {
    startRef.current = Date.now();
    if (timeRef.current) timeRef.current.value = String(startRef.current);
    // Attribution: the page the form is on and the first external referrer host of this session (hostname only).
    if (pageRef.current) pageRef.current.value = location.pathname.replace(/^\/academy/, "") || "/";
    try { if (refRef.current) refRef.current.value = sessionStorage.getItem("cg_ref") ?? ""; if (utmRef.current) utmRef.current.value = sessionStorage.getItem("cg_utm") ?? ""; } catch {}
  }, []);

  useEffect(() => {
    // React resets the form after an action; restore the time-trap value.
    if (timeRef.current) timeRef.current.value = String(startRef.current);
    if (pageRef.current) pageRef.current.value = location.pathname.replace(/^\/academy/, "") || "/";
    try { if (refRef.current) refRef.current.value = sessionStorage.getItem("cg_ref") ?? ""; if (utmRef.current) utmRef.current.value = sessionStorage.getItem("cg_utm") ?? ""; } catch {}
    if (state.status !== "idle") statusRef.current?.focus();
    if (state.status === "success") {
      formRef.current?.reset();
      track(trackEvents[kind], { form: kind, source });
    }
  }, [state]);

  const errors = { ...state.errors, ...clientErrors };
  const values = { ...defaults, ...state.values };
  const formId = `form-${kind}`;

  function validate(e: React.FormEvent<HTMLFormElement>) {
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const res = validateEnquiry(kind, data);
    if (!res.ok) {
      e.preventDefault();
      const fe = res.errors;
      setClientErrors(fe);
      const first = Object.keys(fe)[0];
      e.currentTarget.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
    } else {
      setClientErrors({});
    }
  }

  function clearError(name: string) {
    if (clientErrors[name]) setClientErrors((c) => ({ ...c, [name]: undefined }));
  }

  if (state.status === "success") {
    return (
      <div
        ref={statusRef}
        tabIndex={-1}
        role="status"
        className="flex flex-col items-start rounded-[var(--radius-lg)] border border-success/20 bg-[#f0faf5] p-8 outline-none"
      >
        <CheckCircle2 className="size-8 text-success" aria-hidden />
        <h3 className="mt-5 font-display text-2xl font-semibold">Thank you.</h3>
        <p className="mt-2 max-w-md leading-relaxed text-muted">{state.message}</p>
        <Button variant="secondary" className="mt-7" onClick={() => window.location.reload()}>
          Submit another enquiry
        </Button>
      </div>
    );
  }

  return (
    <form ref={formRef} action={formAction} onSubmit={validate} noValidate aria-describedby={`${formId}-status`} className="grid gap-x-5 gap-y-6 sm:grid-cols-2">
      {/* Honeypot — hidden from people and assistive tech. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor={`${formId}-website`}>Website</label>
        <input id={`${formId}-website`} name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      <input ref={timeRef} type="hidden" name="_t" />
      <input ref={pageRef} type="hidden" name="_page" />
      <input ref={refRef} type="hidden" name="_ref" />
      <input ref={utmRef} type="hidden" name="_utm" />
      <input type="hidden" name="source" value={source ?? "website"} />

      {fields[kind].map((f) => {
        const id = `${formId}-${f.name}`;
        const err = errors[f.name]?.[0];
        const common = {
          id,
          name: f.name,
          required: f.required,
          "aria-invalid": err ? true : undefined,
          "aria-describedby": err ? `${id}-error` : undefined,
          defaultValue: values[f.name] ?? "",
          onChange: () => clearError(f.name),
        };
        return (
          <div key={`${f.name}-${state.values ? "s" : "i"}`} className={cn("flex flex-col gap-2", f.full && "sm:col-span-2")}>
            <Label htmlFor={id}>
              {f.label}
              {f.required && (
                <span className="text-royal" aria-hidden>
                  {" "}
                  *
                </span>
              )}
            </Label>
            {f.type === "textarea" ? (
              <Textarea {...common} placeholder={f.placeholder} rows={5} />
            ) : f.type === "select" ? (
              <NativeSelect {...common}>
                <option value="" disabled>
                  Select an option
                </option>
                {f.options!.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </NativeSelect>
            ) : (
              <Input {...common} type={f.type} autoComplete={f.autoComplete} placeholder={f.placeholder} />
            )}
            {err && (
              <p id={`${id}-error`} className="text-sm text-danger">
                {err}
              </p>
            )}
          </div>
        );
      })}

      <div className="sm:col-span-2">
        <div className="flex items-start gap-3">
          <Checkbox
            id={`${formId}-consent`}
            name="consent"
            value="on"
            aria-invalid={errors.consent ? true : undefined}
            aria-describedby={errors.consent ? `${formId}-consent-error` : undefined}
            onCheckedChange={() => clearError("consent")}
          />
          <Label htmlFor={`${formId}-consent`} className="leading-relaxed font-normal text-muted">
            I agree that Cognicsa Academy may contact me by phone, WhatsApp or email about my enquiry, as described in the{" "}
            <Link href="/privacy" className="text-royal underline underline-offset-2 hover:text-cobalt">
              Privacy Policy
            </Link>
            .
          </Label>
        </div>
        {errors.consent?.[0] && (
          <p id={`${formId}-consent-error`} className="mt-2 text-sm text-danger">
            {errors.consent[0]}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-4 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-subtle">
          Fields marked <span className="text-royal">*</span> are required.
        </p>
        <Button type="submit" size="lg" disabled={pending} className="w-full sm:w-auto">
          {pending ? (
            <>
              <Loader2 className="animate-spin" aria-hidden /> Sending…
            </>
          ) : (
            <>
              {submitLabels[kind]} <ArrowRight className="transition-transform group-hover/btn:translate-x-0.5" />
            </>
          )}
        </Button>
      </div>

      <div id={`${formId}-status`} ref={statusRef} tabIndex={-1} aria-live="polite" className="outline-none sm:col-span-2">
        {state.status === "error" && state.message && (
          <p role="alert" className="flex items-start gap-3 rounded-[var(--radius-md)] border border-danger/20 bg-[#fdf3f3] p-4 text-sm leading-relaxed text-danger">
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
            {state.message}
          </p>
        )}
      </div>
    </form>
  );
}
