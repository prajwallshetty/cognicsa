import { z } from "zod";
import { courses } from "@/lib/academy/content/courses";

const name = z.string().trim().min(2, "Please enter your name.").max(100);
const email = z.string().trim().email("Please enter a valid email address.").max(160);
const phone = z.string().trim().regex(/^(\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}$|^\+?[\d\s()-]{8,18}$/, "Please enter a valid phone number.");
const consent = z.literal("on", { message: "Please confirm you agree to be contacted." });

export const courseOptions = [...courses.map((c) => c.name), "Workshop for my college", "Not sure yet — need guidance"] as const;
export const batchOptions = ["Next available batch", "Weekday", "Weekend", "Evening", "No preference"] as const;
export const qualificationOptions = ["Diploma", "B.E. / B.Tech", "B.Sc / BCA", "M.E. / M.Tech", "M.Sc / MCA", "MBA / Other postgraduate", "Working professional", "Other"] as const;
const year = new Date().getFullYear();
export const graduationYears = Array.from({ length: 12 }, (_, i) => String(year + 2 - i));

export const schemas = {
  admissions: z.object({
    name,
    phone,
    email,
    college: z.string().trim().min(2, "Please enter your college or organisation.").max(160),
    qualification: z.enum(qualificationOptions, { message: "Please choose your qualification." }),
    graduationYear: z.string().regex(/^\d{4}$/, "Please choose your graduation year."),
    course: z.enum(courseOptions, { message: "Please choose a course." }),
    batch: z.enum(batchOptions, { message: "Please choose a batch preference." }),
    consent,
    source: z.string().max(80).optional().default(""),
  }),
  counselling: z.object({
    name,
    phone,
    course: z.enum(courseOptions, { message: "Please choose a course." }),
    consent,
    source: z.string().max(80).optional().default(""),
  }),
  workshop: z.object({
    name,
    email,
    phone,
    college: z.string().trim().min(2, "Please enter your institution.").max(160),
    message: z.string().trim().min(15, "Please tell us a little about your group and dates (at least 15 characters).").max(2000),
    consent,
    source: z.string().max(80).optional().default(""),
  }),
} as const;

export type EnquiryKind = keyof typeof schemas;
export type FormState = {
  status: "idle" | "success" | "error";
  message?: string;
  errors?: Record<string, string[] | undefined>;
  values?: Record<string, string>;
};
export const enquiryLabels: Record<EnquiryKind, string> = {
  admissions: "Admission enquiry",
  counselling: "Counselling request",
  workshop: "Workshop enquiry",
};

export function validateEnquiry(
  kind: EnquiryKind,
  data: Record<string, unknown>,
): { ok: true; data: Record<string, string> } | { ok: false; errors: Record<string, string[] | undefined> } {
  const schema: z.ZodType<Record<string, string>> = schemas[kind];
  const res = schema.safeParse(data);
  if (res.success) return { ok: true, data: res.data };
  return { ok: false, errors: z.flattenError(res.error).fieldErrors as Record<string, string[] | undefined> };
}
