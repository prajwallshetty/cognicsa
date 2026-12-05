import { z } from "zod";

/** Shared by the client (instant feedback) and the server action (authoritative). */
const name = z.string().trim().min(2, "Please enter your name.").max(100, "Name is too long.");
const email = z.string().trim().email("Please enter a valid email address.").max(160);
const phone = z
  .string()
  .trim()
  .regex(/^[+()\d\s-]{7,20}$/, "Please enter a valid phone number.");
const optionalPhone = z.union([z.literal(""), phone]);
const consent = z.literal("on", { message: "Please confirm you agree to be contacted." });

export const enquiryTypes = ["Technology project", "Academy & training", "Innovation partnership", "Careers", "Media", "Other"] as const;
export const programmeOptions = [
  "AI Finishing School",
  "Four-Week AI Training",
  "AI & Applied Technology",
  "Software Development",
  "Two-Day AI Workshop",
  "Workshops & Corporate Training",
  "Not sure yet — need guidance",
] as const;
export const learningModes = ["Classroom", "Live online", "Hybrid", "No preference"] as const;
export const partnershipAreas = [
  "Product engineering partnership",
  "Research collaboration",
  "Technology partnership",
  "Industry collaboration",
  "Other",
] as const;

export const schemas = {
  general: z.object({
    name,
    email,
    phone: optionalPhone,
    company: z.string().trim().max(120).optional().default(""),
    enquiryType: z.enum(enquiryTypes, { message: "Please choose an enquiry type." }),
    message: z.string().trim().min(20, "Please tell us a little more (at least 20 characters).").max(4000),
    consent,
  }),
  academy: z.object({
    name,
    phone,
    email,
    qualification: z.string().trim().min(2, "Please enter your qualification.").max(120),
    college: z.string().trim().max(160).optional().default(""),
    programme: z.enum(programmeOptions, { message: "Please choose a programme." }),
    mode: z.enum(learningModes, { message: "Please choose a learning mode." }),
    consent,
  }),
  partnership: z.object({
    name,
    organization: z.string().trim().min(2, "Please enter your organisation.").max(160),
    email,
    area: z.enum(partnershipAreas, { message: "Please choose an area of interest." }),
    description: z.string().trim().min(30, "Please describe the project (at least 30 characters).").max(4000),
    consent,
  }),
} as const;

export type EnquiryKind = keyof typeof schemas;

export type FormState = {
  status: "idle" | "success" | "error";
  message?: string;
  errors?: Record<string, string[] | undefined>;
  /** Submitted values echoed back so the form keeps them after a server error. */
  values?: Record<string, string>;
};

export const enquiryLabels: Record<EnquiryKind, string> = {
  general: "General enquiry",
  academy: "Academy enquiry",
  partnership: "Innovation partnership enquiry",
};

/** Validates raw form values for a given form; returns parsed data or field errors. */
export function validateEnquiry(
  kind: EnquiryKind,
  data: Record<string, unknown>,
): { ok: true; data: Record<string, string> } | { ok: false; errors: Record<string, string[] | undefined> } {
  const schema: z.ZodType<Record<string, string>> = schemas[kind];
  const res = schema.safeParse(data);
  if (res.success) return { ok: true, data: res.data };
  return { ok: false, errors: z.flattenError(res.error).fieldErrors as Record<string, string[] | undefined> };
}
