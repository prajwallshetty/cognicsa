"use server";

import { headers } from "next/headers";
import { site } from "@/lib/site";
import { attributionFields, pickAttribution } from "@/lib/attribution";
import { deliverEnquiry } from "./deliver";
import { enquiryLabels, schemas, validateEnquiry, type EnquiryKind, type FormState } from "./schemas";

const divisionKeys = ["general", "technologies", "academy", "innovations"] as const;
const MIN_FILL_MS = 2500;
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 5;
// Best-effort, per-instance rate limit. Use a shared store (e.g. Redis) for multi-instance deployments.
const hits = new Map<string, number[]>();

function rateLimited(key: string, now: number) {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(key, recent);
  return recent.length > MAX_PER_WINDOW;
}

export async function submitEnquiry(kind: EnquiryKind, _prev: FormState, formData: FormData): Promise<FormState> {
  if (!(kind in schemas)) return { status: "error", message: "Unknown form." };

  const raw: Record<string, string> = {};
  for (const [k, v] of formData.entries()) if (typeof v === "string" && !k.startsWith("$ACTION")) raw[k] = v;
  const { website, _t, division, ...rest } = raw;
  const attribution = pickAttribution(rest);
  const fields = Object.fromEntries(Object.entries(rest).filter(([k]) => !(attributionFields as readonly string[]).includes(k)));
  const now = Date.now();

  // Spam protection: honeypot field, minimum fill time and rate limiting.
  // Bots get a neutral response so they learn nothing.
  if (website || !_t || now - Number(_t) < MIN_FILL_MS) {
    return { status: "success", message: "Thank you — your enquiry has been received." };
  }
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
  if (rateLimited(ip, now)) {
    return { status: "error", message: "Too many submissions. Please wait a few minutes and try again.", values: fields };
  }

  const parsed = validateEnquiry(kind, fields);
  if (!parsed.ok) {
    return { status: "error", message: "Please check the highlighted fields.", errors: parsed.errors, values: fields };
  }

  // Routing context and campaign source travel with the lead; both are checked or clipped, never trusted as-is.
  const context = {
    ...(division && (divisionKeys as readonly string[]).includes(division) && { division }),
    ...attribution,
  };
  const result = await deliverEnquiry(kind, enquiryLabels[kind], { ...parsed.data, ...context });
  if (result.ok) {
    return { status: "success", message: "Thank you — your enquiry has been sent. Our team will be in touch soon." };
  }
  if (result.reason === "not_configured") {
    console.warn(`[enquiry] ${kind} submission validated but not delivered: no delivery method configured (see .env.example).`);
    return {
      status: "error",
      message: `Online submissions aren't connected yet, so your enquiry was not sent. Please email us at ${site.contact.email}.`,
      values: fields,
    };
  }
  return {
    status: "error",
    message: `We couldn't send your enquiry just now. Please try again, or email us at ${site.contact.email}.`,
    values: fields,
  };
}
