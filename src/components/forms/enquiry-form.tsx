"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { AlertCircle, ArrowRight, CheckCircle2, Loader2 } from "lucide-react";
import { submitEnquiry } from "@/lib/enquiry/actions";
import {
  enquiryTypes,
  learningModes,
  partnershipAreas,
  programmeOptions,
  validateEnquiry,
  type EnquiryKind,
  type FormState,
  xrPathways,
  xrRoles,
} from "@/lib/enquiry/schemas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { track, trackDivisionEnquiry } from "@/lib/analytics";
import { attributionFields, readAttribution } from "@/lib/attribution";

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
  general: [
    { name: "name", label: "Name", type: "text", required: true, autoComplete: "name" },
    { name: "email", label: "Email", type: "email", required: true, autoComplete: "email" },
    { name: "phone", label: "Phone", type: "tel", autoComplete: "tel", placeholder: "Optional" },
    { name: "company", label: "Company", type: "text", autoComplete: "organization", placeholder: "Optional" },
    { name: "enquiryType", label: "Enquiry type", type: "select", required: true, options: enquiryTypes, full: true },
    { name: "message", label: "Message", type: "textarea", required: true, full: true, placeholder: "Tell us about your project, challenge or question." },
  ],
  academy: [
    { name: "name", label: "Student name", type: "text", required: true, autoComplete: "name" },
    { name: "phone", label: "Phone", type: "tel", required: true, autoComplete: "tel" },
    { name: "email", label: "Email", type: "email", required: true, autoComplete: "email", full: true },
    { name: "qualification", label: "Qualification", type: "text", required: true, placeholder: "e.g. B.E. Computer Science, 2025" },
    { name: "college", label: "College", type: "text", placeholder: "Optional" },
    { name: "programme", label: "Programme interested in", type: "select", required: true, options: programmeOptions },
    { name: "mode", label: "Preferred learning mode", type: "select", required: true, options: learningModes },
  ],
  xr: [
    { name: "name", label: "Full name", type: "text", required: true, autoComplete: "name" },
    { name: "email", label: "Email", type: "email", required: true, autoComplete: "email" },
    { name: "phone", label: "Phone", type: "tel", required: true, autoComplete: "tel" },
    { name: "currentRole", label: "Current role or course", type: "text", required: true, placeholder: "e.g. B.E. Mechanical, final year" },
    { name: "audience", label: "I am a", type: "select", required: true, options: xrRoles },
    { name: "pathway", label: "Interested pathway", type: "select", required: true, options: xrPathways },
    { name: "mode", label: "Preferred learning mode", type: "select", required: true, options: learningModes, full: true },
    { name: "message", label: "Message", type: "textarea", full: true, placeholder: "Optional: what would you like to build or learn?" },
  ],
  partnership: [
    { name: "name", label: "Name", type: "text", required: true, autoComplete: "name" },
    { name: "organization", label: "Organisation", type: "text", required: true, autoComplete: "organization" },
    { name: "email", label: "Email", type: "email", required: true, autoComplete: "email" },
    { name: "area", label: "Area of interest", type: "select", required: true, options: partnershipAreas },
    { name: "description", label: "Project description", type: "textarea", required: true, full: true, placeholder: "What would you like to build or explore together?" },
  ],
};

const submitLabels: Record<EnquiryKind, string> = {
  general: "Send enquiry",
  academy: "Request counselling",
  xr: "Enquire about the programme",
  partnership: "Submit partnership enquiry",
};

const initial: FormState = { status: "idle" };

const kindDivision: Record<EnquiryKind, string> = { general: "general", academy: "academy", xr: "academy", partnership: "innovations" };

type Props = {
  kind: EnquiryKind;
  defaults?: Record<string, string>;
  /** Overrides the default submit label for this form kind. */
  submitLabel?: string;
  /** Which division the enquiry is for; defaults from the form kind. */
  division?: string;
  /** Short page label sent with form_start / form_submit (never personal data). */
  pageContext?: string;
};

export function EnquiryForm({ kind, defaults, submitLabel, division = kindDivision[kind], pageContext }: Props) {
  const [state, formAction, pending] = useActionState(submitEnquiry.bind(null, kind), initial);
  const [clientErrors, setClientErrors] = useState<Record<string, string[] | undefined>>({});
  const timeRef = useRef<HTMLInputElement>(null);
  const attributionRef = useRef<HTMLDivElement>(null);
  const statusRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const programmeRef = useRef<string | undefined>(undefined);
  const enquiryTypeRef = useRef<string | undefined>(undefined);
  const choiceRef = useRef<{ audience?: string; pathway?: string }>({});
  const startedRef = useRef(false);
  function markStarted() {
    if (startedRef.current) return;
    startedRef.current = true;
    track("form_start", { form_type: kind, page_context: pageContext });
  }

  // Hidden values only known in the browser: time trap and campaign source.
  // Set after mount (keeps prerendering deterministic) and again after React resets the form.
  const startRef = useRef(0);
  function fillHidden() {
    if (timeRef.current) timeRef.current.value = String(startRef.current);
    const a = readAttribution();
    attributionRef.current?.querySelectorAll("input").forEach((el) => (el.value = a[el.name as keyof typeof a] ?? ""));
  }
  useEffect(() => {
    startRef.current = Date.now();
    fillHidden();
  }, []);

  useEffect(() => {
    fillHidden();
    if (state.status !== "idle") statusRef.current?.focus();
    if (state.status === "success") {
      formRef.current?.reset();
      // Only after the enquiry was actually delivered. No names, emails or messages, just what kind of enquiry it was.
      track("contact_form_submit", { form_type: kind, division, enquiry_type: enquiryTypeRef.current });
      trackDivisionEnquiry(division, "form");
      if (kind === "academy" || kind === "xr") track("course_registration", { programme: programmeRef.current });
      if (enquiryTypeRef.current === "Technology project") track("service_enquiry", { method: "form" });
      // Only the chosen options, which are fixed lists: never names, contacts or messages.
      track("form_submit", { form_type: kind, page_context: pageContext, audience: choiceRef.current.audience, pathway: choiceRef.current.pathway });
    }
  }, [state, kind, division, pageContext]);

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
      programmeRef.current = kind === "xr" ? "AR / VR / XR & Spatial Computing" : data.programme;
      choiceRef.current = kind === "xr" ? { audience: data.audience, pathway: data.pathway } : {};
      enquiryTypeRef.current = data.enquiryType;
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
          Send another enquiry
        </Button>
      </div>
    );
  }

  return (
    <form ref={formRef} action={formAction} onSubmit={validate} onFocusCapture={markStarted} noValidate aria-describedby={`${formId}-status`} data-form-kind={kind} className="grid gap-x-5 gap-y-6 sm:grid-cols-2">
      {/* Honeypot — hidden from people and assistive tech. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor={`${formId}-website`}>Website</label>
        <input id={`${formId}-website`} name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      <input ref={timeRef} type="hidden" name="_t" />
      <input type="hidden" name="division" value={division} />
      <div ref={attributionRef} hidden>
        {attributionFields.map((f) => (
          <input key={f} type="hidden" name={f} />
        ))}
      </div>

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
            key={state.values ? "s" : "i"}
            defaultChecked={state.values?.consent === "on"}
            id={`${formId}-consent`}
            name="consent"
            value="on"
            aria-invalid={errors.consent ? true : undefined}
            aria-describedby={errors.consent ? `${formId}-consent-error` : undefined}
            onCheckedChange={() => clearError("consent")}
          />
          <Label htmlFor={`${formId}-consent`} className="leading-relaxed font-normal text-muted">
            I agree that Cognicsa may use these details to respond to my enquiry, as described in the{" "}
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
              {submitLabel ?? submitLabels[kind]} <ArrowRight className="transition-transform group-hover/btn:translate-x-0.5" />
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
