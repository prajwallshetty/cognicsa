"use client";

/**
 * Privacy-aware event tracking. Events are only pushed to the data layer
 * after the visitor has accepted analytics cookies, and only when a
 * tracking ID has been configured.
 */
export const CONSENT_KEY = "cognicsa-academy-consent";
export type ConsentState = "granted" | "denied" | null;

type Win = Window & { dataLayer?: unknown[]; gtag?: (...a: unknown[]) => void; fbq?: (...a: unknown[]) => void };

export function readConsent(): ConsentState {
  try {
    const v = localStorage.getItem(CONSENT_KEY);
    return v === "granted" || v === "denied" ? v : null;
  } catch {
    return null;
  }
}

export const trackingEnabled = Boolean(process.env.NEXT_PUBLIC_GTM_ID || process.env.NEXT_PUBLIC_GA4_ID || process.env.NEXT_PUBLIC_META_PIXEL_ID);

export type TrackEvent =
  | "whatsapp_click"
  | "generate_lead" // admissions form submitted
  | "counselling_request"
  | "workshop_enquiry"
  | "phone_click"
  | "email_click";

export function track(event: TrackEvent, params: Record<string, string | number | undefined> = {}) {
  if (typeof window === "undefined" || !trackingEnabled || readConsent() !== "granted") return;
  const w = window as Win;
  const payload = { event, ...params };
  (w.dataLayer ??= []).push(payload);
  if (!process.env.NEXT_PUBLIC_GTM_ID && w.gtag) w.gtag("event", event, params);
  if (w.fbq && (event === "generate_lead" || event === "counselling_request")) w.fbq("track", "Lead");
}
