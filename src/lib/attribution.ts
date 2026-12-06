/**
 * Campaign attribution for enquiries. UTM parameters from the landing URL are kept for the browser
 * session and sent with any enquiry form, so each lead records the campaign that brought it.
 * They go only to the enquiry itself, never to analytics tools.
 */

export const attributionFields = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "landing_page", "referrer"] as const;
export type Attribution = Partial<Record<(typeof attributionFields)[number], string>>;

const KEY = "cognicsa-attribution";
const clip = (v: string) => v.slice(0, 200);

/** Call once per page view; a new campaign link replaces the stored one. */
export function captureAttribution() {
  try {
    const params = new URLSearchParams(window.location.search);
    const utm: Attribution = {};
    for (const f of attributionFields) {
      const v = params.get(f);
      if (v) utm[f] = clip(v);
    }
    // The site that sent the visitor (host only), or "direct"; used to classify the lead's channel.
    let referrer = "direct";
    try {
      const r = document.referrer ? new URL(document.referrer) : null;
      if (r && r.origin !== window.location.origin) referrer = clip(r.hostname);
    } catch {}
    if (Object.keys(utm).length > 0) {
      utm.landing_page = clip(window.location.pathname);
      utm.referrer = referrer;
      sessionStorage.setItem(KEY, JSON.stringify(utm));
    } else if (!sessionStorage.getItem(KEY)) {
      sessionStorage.setItem(KEY, JSON.stringify({ landing_page: clip(window.location.pathname), referrer }));
    }
  } catch {
    // Storage can be blocked; attribution is then simply missing.
  }
}

export function readAttribution(): Attribution {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) ?? "{}") as Record<string, unknown>;
    return Object.fromEntries(attributionFields.filter((f) => typeof v[f] === "string").map((f) => [f, v[f] as string]));
  } catch {
    return {};
  }
}

/** Server side: picks the attribution fields out of a submission, trimmed to a safe length. */
export function pickAttribution(raw: Record<string, string>): Attribution {
  return Object.fromEntries(attributionFields.filter((f) => raw[f]).map((f) => [f, clip(raw[f].trim())]));
}
