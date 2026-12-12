"use server";

import { headers } from "next/headers";
import { site } from "@/lib/site";
import { attributionFields, pickAttribution } from "@/lib/attribution";
import { discardLead, recordLead } from "@/lib/services/growth/leads";
import { normalizePath } from "@/lib/seo/paths";
import { deliverEnquiry } from "./deliver";
import { XR_ENQUIRY_OPTION } from "@/lib/content/xr-programme";
import { enquiryLabels, schemas, validateEnquiry, type EnquiryKind, type FormState } from "./schemas";

const divisionKeys = ["general", "technologies", "academy", "innovations"] as const;
const MIN_FILL_MS = 2500;
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 5;
// Best-effort, per-instance rate limit. Use a shared store (e.g. Redis) for multi-instance deployments.
const hits = new Map<string, number[]>();

/** Path of the page the form was sent from, when the request came from this site. */
function pagePath(referer: string | null) {
  if (!referer) return undefined;
  try {
    const u = new URL(referer);
    return u.origin === new URL(site.url).origin || u.hostname === "localhost" || u.hostname.endsWith(".vercel.app") ? normalizePath(u.pathname) : undefined;
  } catch {
    return undefined;
  }
}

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

  // Anonymous lead record for the admin analytics (no name, e-mail or phone is stored). Does nothing without a
  // database; the enquiry is delivered exactly as before either way.
  const programme = kind === "xr" ? XR_ENQUIRY_OPTION : "programme" in parsed.data ? parsed.data.programme : undefined;
  const leadRef = await recordLead({
    kind: kind === "academy" ? (/workshop/i.test(programme ?? "") ? "workshop" : "admissions") : kind === "xr" ? "admissions" : kind,
    course: programme,
    page: pagePath(h.get("referer")),
    referrer: attribution.referrer === "direct" ? "direct" : attribution.referrer ? `https://${attribution.referrer}` : undefined,
    utm: { source: attribution.utm_source, medium: attribution.utm_medium, campaign: attribution.utm_campaign },
    contact: { phone: "phone" in parsed.data ? parsed.data.phone : undefined, email: parsed.data.email },
  });

  const result = await deliverEnquiry(kind, enquiryLabels[kind], { ...(kind === "xr" && { programme: XR_ENQUIRY_OPTION }), ...parsed.data, ...context, ...(leadRef && { reference: leadRef }) });
  if (!result.ok) await discardLead(leadRef);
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
