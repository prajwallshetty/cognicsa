import "server-only";
import { createHmac } from "node:crypto";
import { cacheLife, cacheTag, updateTag } from "next/cache";
import { db } from "@/lib/prisma";
import { deliverEnquiry } from "@/lib/enquiry/deliver";
import { cleanFields, csvCell, FORM_KINDS, SUBMISSION_STATUSES, validateSubmission, type FormField } from "./form-rules";
import { spamScore } from "./rules";
import type { Actor } from "./pages";
import { safeRead } from "./safe-read";

const fail = (m: string): never => { throw new Error(m); };
const clip = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);

export type FormInput = { name: string; slug: string; kind?: string; fields: unknown; successMessage?: string; consentText?: string; notifyEmail?: string; status?: string };

export async function saveForm(_a: Actor, id: string | null, input: FormInput) {
  const name = clip(input.name, 120) || fail("Enter a form name.");
  const slug = clip(input.slug || name, 60).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || fail("Enter a slug.");
  const f = cleanFields(input.fields);
  if (!f.ok) fail(f.error);
  const notify = clip(input.notifyEmail, 200);
  if (notify && !notify.split(",").every((e) => /^[^\s@<>"]+@[^\s@<>"]+\.[A-Za-z]{2,}$/.test(e.trim()))) fail("Notification address is not valid.");
  const data = {
    slug, name, kind: (FORM_KINDS as readonly string[]).includes(String(input.kind)) ? String(input.kind) : "general",
    fields: (f as { ok: true; fields: FormField[] }).fields as never,
    successMessage: clip(input.successMessage, 300) || "Thank you. We have received your message and will reply soon.",
    consentText: clip(input.consentText, 400) || null, notifyEmail: notify || null,
    status: ["DRAFT", "PUBLISHED", "ARCHIVED"].includes(String(input.status)) ? String(input.status) : "DRAFT",
  };
  const clash = await db().cmsForm.findFirst({ where: { slug, ...(id ? { id: { not: id } } : {}) }, select: { id: true } });
  if (clash) fail("Another form already uses that slug.");
  const row = id ? await db().cmsForm.update({ where: { id }, data }) : await db().cmsForm.create({ data });
  updateTag("cms-forms");
  return row;
}

export async function publicForm(slug: string) {
  "use cache";
  cacheTag("cms-forms");
  cacheLife("minutes");
  return safeRead("form", null, async () => {
    const f = await db().cmsForm.findFirst({ where: { slug, status: "PUBLISHED" } });
    return f ? { id: f.id, slug: f.slug, name: f.name, fields: f.fields as unknown as FormField[], successMessage: f.successMessage, consentText: f.consentText } : null;
  });
}

// ---- simple in-memory rate limit (per instance; add a shared store for multi-instance deployments)
const hits = new Map<string, number[]>();
export function rateLimited(ip: string, max = 8, windowMs = 10 * 60_000): boolean {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < windowMs);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
  return list.length > max;
}

const dupeKey = (formId: string, values: Record<string, string>) => createHmac("sha256", process.env.CRON_SECRET || process.env.ADMIN_PASSKEY || "cms").update(formId + "|" + Object.entries(values).filter(([, v]) => v).map(([k, v]) => `${k}=${v.toLowerCase()}`).sort().join("|")).digest("hex");

export async function submitForm(slug: string, raw: Record<string, unknown>, meta: { sourcePage?: string }): Promise<{ ok: true; message: string; duplicate?: boolean } | { ok: false; errors?: Record<string, string>; error?: string }> {
  const form = await db().cmsForm.findFirst({ where: { slug, status: "PUBLISHED" } });
  if (!form) return { ok: false, error: "This form is not available." };
  const fields = form.fields as unknown as FormField[];
  const v = validateSubmission(fields, raw);
  if (!v.ok) return { ok: false, errors: v.errors };
  const score = spamScore(Object.values(v.values), clip(raw.website, 200));
  if (score >= 100) return { ok: true, message: form.successMessage }; // honeypot: look successful, store nothing
  const hash = dupeKey(form.id, v.values);
  const dup = await db().cmsSubmission.findFirst({ where: { formId: form.id, dupeHash: hash, createdAt: { gte: new Date(Date.now() - 24 * 3600_000) } }, select: { id: true } });
  if (dup) return { ok: true, message: form.successMessage, duplicate: true }; // the same enquiry within 24 h is not stored twice
  const row = await db().cmsSubmission.create({ data: { formId: form.id, data: v.values as never, sourcePage: clip(meta.sourcePage, 200).startsWith("/") ? clip(meta.sourcePage, 200) : null, dupeHash: hash, spamScore: score, status: score >= 50 ? "SPAM" : "NEW" } });
  if (score < 50) {
    // Email notification through the existing configured delivery (Resend or webhook); stored either way.
    const sent = await deliverEnquiry(form.kind, form.name, { name: v.values.name || v.values.full_name || "Website visitor", email: v.values.email ?? "", ...v.values }).catch(() => ({ ok: false as const }));
    if (sent.ok) await db().cmsSubmission.update({ where: { id: row.id }, data: { emailed: true } });
  }
  return { ok: true, message: form.successMessage };
}

export async function listSubmissions(opts: { q?: string; status?: string; formId?: string; page?: number; take?: number }) {
  const take = opts.take ?? 25;
  const where = {
    ...(opts.status && (SUBMISSION_STATUSES as readonly string[]).includes(opts.status) ? { status: opts.status } : {}),
    ...(opts.formId ? { formId: opts.formId } : {}),
    ...(opts.q ? { OR: [{ notes: { contains: opts.q, mode: "insensitive" as const } }, { data: { string_contains: opts.q } }, { assigneeEmail: { contains: opts.q, mode: "insensitive" as const } }] } : {}),
  };
  const [rows, total] = await Promise.all([
    db().cmsSubmission.findMany({ where, orderBy: { createdAt: "desc" }, take, skip: ((opts.page ?? 1) - 1) * take, include: { form: { select: { name: true, slug: true } } } }),
    db().cmsSubmission.count({ where }),
  ]);
  return { rows, total, take };
}

export async function updateSubmission(_a: Actor, id: string, patch: { status?: string; assigneeEmail?: string; notes?: string }) {
  const data: Record<string, unknown> = {};
  if (patch.status != null) { if (!(SUBMISSION_STATUSES as readonly string[]).includes(patch.status)) fail("Unknown status."); data.status = patch.status; }
  if (patch.assigneeEmail != null) data.assigneeEmail = clip(patch.assigneeEmail, 200) || null;
  if (patch.notes != null) data.notes = String(patch.notes).slice(0, 5000);
  return db().cmsSubmission.update({ where: { id }, data });
}

export async function submissionsCsv(opts: { status?: string; formId?: string }) {
  const rows = await db().cmsSubmission.findMany({ where: { ...(opts.status ? { status: opts.status } : {}), ...(opts.formId ? { formId: opts.formId } : {}) }, orderBy: { createdAt: "desc" }, take: 5000, include: { form: { select: { name: true } } } });
  const keys = [...new Set(rows.flatMap((r) => Object.keys(r.data as object)))];
  const head = ["Submitted (UTC)", "Form", "Status", "Assigned to", "Source page", "Spam score", ...keys, "Notes"];
  return [head, ...rows.map((r) => [r.createdAt.toISOString(), r.form.name, r.status, r.assigneeEmail ?? "", r.sourcePage ?? "", r.spamScore, ...keys.map((k) => (r.data as Record<string, string>)[k] ?? ""), r.notes])].map((l) => l.map(csvCell).join(",")).join("\r\n");
}
