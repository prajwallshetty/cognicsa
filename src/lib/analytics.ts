/**
 * Marketing measurement. Every tool is optional and switched on by its environment variable;
 * nothing loads, and no event is sent, until the visitor accepts analytics cookies.
 *
 * Events (snake_case, one per meaningful action, never any personal data):
 *   whatsapp_click       a WhatsApp button was clicked         { division, page_context, placement }
 *   contact_form_submit  any enquiry form was sent             { form_type, division }
 *   course_registration  an Academy form was sent              { programme }
 *   academy_enquiry      an Academy enquiry was made           { method: "form" | "whatsapp" }
 *   technology_enquiry   a Technologies enquiry was made       { method }
 *   innovation_enquiry   an Innovations enquiry was made       { method }
 *   form_start           first interaction with an enquiry form { form_type, page_context }
 *   form_submit          an enquiry form was sent successfully { form_type, page_context, audience?, pathway? }
 *   cta_click            a tracked call-to-action was clicked  { cta, page_context, placement }
 */
import { eventDestination } from "@/lib/seo/tracking";

export type AnalyticsEvent =
  | "whatsapp_click"
  | "contact_form_submit"
  | "course_registration"
  | "academy_enquiry"
  | "technology_enquiry"
  | "innovation_enquiry"
  | "form_start"
  | "form_submit"
  | "cta_click";

/** Every event this website can send (used by the tracking diagnostics to compare against what GA4 has actually received). */
export const trackedEvents: AnalyticsEvent[] = ["whatsapp_click", "contact_form_submit", "course_registration", "academy_enquiry", "technology_enquiry", "innovation_enquiry", "form_start", "form_submit", "cta_click"];

type Params = Record<string, string | number | undefined>;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
  }
}

/** IDs are only accepted in their usual shape, since they are written into inline scripts. */
const id = (v: string | undefined, re: RegExp) => (v && re.test(v.trim()) ? v.trim() : null);

export const analyticsIds = {
  ga4: id(process.env.NEXT_PUBLIC_GA4_ID, /^G-[A-Z0-9]+$/i),
  gtm: id(process.env.NEXT_PUBLIC_GTM_ID, /^GTM-[A-Z0-9]+$/i),
  metaPixel: id(process.env.NEXT_PUBLIC_META_PIXEL_ID, /^\d{6,20}$/),
};

export const analyticsConfigured = Boolean(analyticsIds.ga4 || analyticsIds.gtm || analyticsIds.metaPixel);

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
  if (!analyticsConfigured || readConsent() !== "granted") return;
  // One destination per event, so nothing is counted twice: with a GTM container the container owns GA4 (it reads the dataLayer);
  // without one, the site's own GA4 tag receives the event.
  const dest = eventDestination(analyticsIds);
  if (dest === "gtm") window.dataLayer?.push({ event, ...p });
  else if (dest === "ga4") window.gtag?.("event", event, p);
  if (analyticsIds.metaPixel) window.fbq?.("trackCustom", event, p);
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
