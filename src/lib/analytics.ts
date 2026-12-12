/**
 * Marketing measurement. Every tool is optional and switched on by its environment variable;
 * nothing loads, and no event is sent, until the visitor accepts analytics cookies.
 *
 * Events (snake_case, one per meaningful action, never any personal data):
 *   whatsapp_click       a WhatsApp button was clicked         { division, page_context, placement }
 *   contact_form_submit  any enquiry form was sent             { form_type, division, enquiry_type }
 *   course_registration  an Academy form was sent              { programme }
 *   academy_enquiry      an Academy enquiry was made           { method: "form" | "whatsapp" }
 *   technology_enquiry   a Technologies enquiry was made       { method }
 *   innovation_enquiry   an Innovations enquiry was made       { method }
 *   service_enquiry      a technology-project enquiry was sent { method }
 *   form_start           first interaction with an enquiry form { form_type, page_context }
 *   form_submit          an enquiry form was sent successfully { form_type, page_context, audience?, pathway? }
 *   cta_click            an enquiry or contact call to action  { cta_id, cta_text, link_type, link_path, page_path }
 *
 * Page views (including client-side navigation) are recorded by GA4 enhanced measurement, not by this file.
 */
import { eventDestination, TAG_FORMATS, type TagIds } from "@/lib/seo/tracking";

export type AnalyticsEvent =
  | "whatsapp_click"
  | "contact_form_submit"
  | "course_registration"
  | "academy_enquiry"
  | "technology_enquiry"
  | "innovation_enquiry"
  | "service_enquiry"
  | "form_start"
  | "form_submit"
  | "cta_click";

/** Every event this website can send (used by the tracking diagnostics to compare against what GA4 has actually received). */
export const trackedEvents: AnalyticsEvent[] = ["whatsapp_click", "contact_form_submit", "course_registration", "academy_enquiry", "technology_enquiry", "innovation_enquiry", "service_enquiry", "form_start", "form_submit", "cta_click"];

type Params = Record<string, string | number | undefined>;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
    google_tag_manager?: Record<string, unknown>;
  }
}

/** IDs are only accepted in their usual shape, since they are written into inline scripts. */
const id = (v: string | undefined, re: RegExp) => (v && re.test(v.trim().toUpperCase()) ? v.trim().toUpperCase() : null);

/** Build-time values. The website uses the server-resolved configuration (admin setting first); these are the fallback. */
export const analyticsIds: TagIds = {
  ga4: id(process.env.NEXT_PUBLIC_GA4_ID, TAG_FORMATS.ga4),
  gtm: id(process.env.NEXT_PUBLIC_GTM_ID, TAG_FORMATS.gtm),
  metaPixel: id(process.env.NEXT_PUBLIC_META_PIXEL_ID, TAG_FORMATS.metaPixel),
};

/** The tags the page actually loaded (set by the <Analytics> component from the server configuration). */
let active: TagIds = { ga4: null, gtm: null, metaPixel: null };
export const setActiveTags = (ids: TagIds) => { active = ids; };
const anyTag = (ids: TagIds) => Boolean(ids.ga4 || ids.gtm || ids.metaPixel);

export const CONSENT_KEY = "cognicsa-analytics-consent";
export type Consent = "granted" | "denied";

export function readConsent(): Consent | null {
  try {
    const v = localStorage.getItem(CONSENT_KEY);
    return v === "granted" || v === "denied" ? v : null;
  } catch {
    return null;
  }
}

export function track(event: AnalyticsEvent, params: Params = {}) {
  if (typeof window === "undefined") return;
  const p = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== ""));
  if (process.env.NODE_ENV !== "production") console.info("[analytics]", event, p);
  if (!anyTag(active) || readConsent() !== "granted") return;
  // One destination per event, so nothing is counted twice. Both routes use a gtag() command: with GTM it is read by the
  // Google tag inside the container (a plain dataLayer event would need its own GA4 event tag, which the container lacks).
  if (eventDestination(active)) window.gtag?.("event", event, p);
  if (active.metaPixel) window.fbq?.("trackCustom", event, p);
}

const divisionEvent = {
  academy: "academy_enquiry",
  technologies: "technology_enquiry",
  innovations: "innovation_enquiry",
} as const;

/** Fires the division's enquiry event, if the enquiry belongs to a division. */
export function trackDivisionEnquiry(division: string, method: "form" | "whatsapp") {
  if (division in divisionEvent) track(divisionEvent[division as keyof typeof divisionEvent], { method });
}
