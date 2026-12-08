/** Pure form-builder rules: field schema, validation of a submission, CSV escaping. */
export type FormField = { key: string; label: string; type: "text" | "email" | "phone" | "textarea" | "select" | "checkbox" | "radio" | "consent"; required?: boolean; options?: string[]; placeholder?: string; max?: number };
export const FIELD_TYPES = ["text", "email", "phone", "textarea", "select", "checkbox", "radio", "consent"] as const;
export const FORM_KINDS = ["contact", "software", "ai-automation", "training", "internship", "general"] as const;

const clip = (v: unknown, n: number) => String(v ?? "").replace(/\u0000/g, "").slice(0, n);

export function cleanFields(input: unknown): { ok: true; fields: FormField[] } | { ok: false; error: string } {
  if (!Array.isArray(input)) return { ok: false, error: "Fields must be a list." };
  if (input.length < 1) return { ok: false, error: "Add at least one field." };
  if (input.length > 30) return { ok: false, error: "A form can have at most 30 fields." };
  const keys = new Set<string>();
  const out: FormField[] = [];
  for (const raw of input) {
    const r = (raw ?? {}) as Record<string, unknown>;
    const type = (FIELD_TYPES as readonly string[]).includes(String(r.type)) ? (String(r.type) as FormField["type"]) : "text";
    const label = clip(r.label, 120).trim();
    if (!label) return { ok: false, error: "Every field needs a label." };
    let key = clip(r.key, 40).toLowerCase().replace(/[^a-z0-9_]+/g, "_").replace(/^_+|_+$/g, "") || label.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40);
    if (!key || ["website", "__proto__", "constructor"].includes(key)) key = `f_${out.length + 1}`; // "website" is the spam honeypot
    while (keys.has(key)) key = `${key}_2`;
    keys.add(key);
    const options = (type === "select" || type === "radio") ? (Array.isArray(r.options) ? r.options : String(r.options ?? "").split("\n")).map((o) => clip(o, 80).trim()).filter(Boolean).slice(0, 30) : undefined;
    if ((type === "select" || type === "radio") && (!options || options.length < 2)) return { ok: false, error: `“${label}” needs at least two options.` };
    out.push({ key, label, type, required: r.required === true || type === "consent" && r.required !== false, options, placeholder: clip(r.placeholder, 120) || undefined, max: Math.max(1, Math.min(5000, Number(r.max) || (type === "textarea" ? 2000 : 200))) });
  }
  return { ok: true, fields: out };
}

const EMAIL = /^[^\s@<>"]{1,64}@[^\s@<>"]{1,255}\.[A-Za-z]{2,}$/;
const PHONE = /^[+()\-\s\d.]{7,20}$/;

/** Validates a visitor's submission against the form's fields; returns cleaned values (strings) or per-field errors. */
export function validateSubmission(fields: FormField[], raw: Record<string, unknown>): { ok: true; values: Record<string, string> } | { ok: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const values: Record<string, string> = {};
  for (const f of fields) {
    const v = raw[f.key];
    const s = f.type === "checkbox" || f.type === "consent" ? (v === true || v === "true" || v === "on" || v === "yes" ? "Yes" : "") : Array.isArray(v) ? v.map((x) => clip(x, 80)).join(", ") : clip(v, f.max ?? 200).trim();
    if (f.required && !s) { errors[f.key] = f.type === "consent" ? "Please tick to continue." : "This field is required."; continue; }
    if (!s) { values[f.key] = ""; continue; }
    if (f.type === "email" && !EMAIL.test(s)) errors[f.key] = "Enter a valid email address.";
    else if (f.type === "phone" && !PHONE.test(s)) errors[f.key] = "Enter a valid phone number.";
    else if ((f.type === "select" || f.type === "radio") && !f.options?.includes(s)) errors[f.key] = "Choose one of the listed options.";
    values[f.key] = s;
  }
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, values };
}

/** CSV cell escaping, including neutralising spreadsheet formula injection (=, +, -, @ at the start). */
export function csvCell(v: unknown): string {
  let s = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
export const SUBMISSION_STATUSES = ["NEW", "CONTACTED", "IN_PROGRESS", "CONVERTED", "CLOSED", "SPAM"] as const;
