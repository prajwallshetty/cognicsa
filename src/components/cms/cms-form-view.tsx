"use client";

import { useState } from "react";
import type { FormField } from "@/lib/cms/form-rules";
import { Button } from "@/components/ui/button";

const input = "w-full rounded-[10px] border border-line-strong bg-white px-3 py-2.5 text-[0.9375rem] outline-none focus:border-royal focus:ring-2 focus:ring-royal/20";

/** Public form renderer for forms built in the CMS. Posts JSON to /api/cms/forms/[slug]; includes a hidden honeypot field. */
export function CmsFormView({ slug, name, fields, consentText, successMessage, sourcePage }: { slug: string; name: string; fields: FormField[]; consentText?: string | null; successMessage: string; sourcePage: string }) {
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const body: Record<string, unknown> = { website: fd.get("website"), sourcePage };
    for (const f of fields) body[f.key] = f.type === "checkbox" || f.type === "consent" ? fd.get(f.key) === "on" : fd.get(f.key);
    setState("sending"); setErrors({}); setMessage("");
    try {
      const r = await fetch(`/api/cms/forms/${slug}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json();
      if (r.ok && j.ok) { setState("done"); setMessage(j.message || successMessage); return; }
      setErrors(j.errors ?? {}); setMessage(j.error ?? (j.errors ? "Please check the highlighted fields." : "Something went wrong. Please try again."));
    } catch { setMessage("We could not send your message. Please check your connection and try again."); }
    setState("idle");
  }

  if (state === "done") return <p role="status" className="rounded-[var(--radius-md)] border border-line bg-mist p-6 text-lg">{message}</p>;
  return (
    <form onSubmit={onSubmit} noValidate aria-label={name} className="space-y-4">
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      {fields.map((f) => {
        const id = `${slug}-${f.key}`, err = errors[f.key];
        const lab = <label htmlFor={id} className="mb-1.5 block text-sm font-medium">{f.label}{f.required && <span aria-hidden className="text-danger"> *</span>}</label>;
        const common = { id, name: f.key, "aria-invalid": err ? true : undefined, "aria-describedby": err ? `${id}-err` : undefined } as const;
        return (
          <div key={f.key}>
            {f.type === "checkbox" || f.type === "consent" ? (
              <label className="flex items-start gap-3 text-sm"><input type="checkbox" {...common} className="mt-1 size-4" /><span>{f.type === "consent" && consentText ? consentText : f.label}{f.required && <span aria-hidden className="text-danger"> *</span>}</span></label>
            ) : f.type === "radio" ? (
              <fieldset><legend className="mb-1.5 text-sm font-medium">{f.label}{f.required && <span aria-hidden className="text-danger"> *</span>}</legend>{f.options?.map((o) => <label key={o} className="mr-4 inline-flex items-center gap-2 text-sm"><input type="radio" name={f.key} value={o} />{o}</label>)}</fieldset>
            ) : f.type === "select" ? (<>{lab}<select {...common} defaultValue="" className={input}><option value="" disabled>Select…</option>{f.options?.map((o) => <option key={o}>{o}</option>)}</select></>)
            : f.type === "textarea" ? (<>{lab}<textarea {...common} rows={5} maxLength={f.max} placeholder={f.placeholder} className={input} /></>)
            : (<>{lab}<input {...common} type={f.type === "email" ? "email" : f.type === "phone" ? "tel" : "text"} maxLength={f.max} placeholder={f.placeholder} autoComplete={f.type === "email" ? "email" : f.type === "phone" ? "tel" : undefined} className={input} /></>)}
            {err && <p id={`${id}-err`} role="alert" className="mt-1 text-sm text-danger">{err}</p>}
          </div>
        );
      })}
      {message && state === "idle" && <p role="alert" className="text-sm text-danger">{message}</p>}
      <Button type="submit" disabled={state === "sending"}>{state === "sending" ? "Sending…" : "Send"}</Button>
    </form>
  );
}
