/** Configuration problems that would double-count or mis-record tracking. Pure, so it can be tested without a server. */
export type TagIds = { gtm: string | null; ga4: string | null; metaPixel: string | null };

export function trackingWarnings(ids: TagIds, raw: { gtm: string; ga4: string; metaPixel: string }, siteUrl: string, nodeEnv: string | undefined) {
  const w: string[] = [];
  if (ids.gtm && ids.ga4) w.push("Both a GTM container and a GA4 ID are set. The site loads only GTM and ignores the GA4 ID, so page views are not counted twice. GA4 must be configured inside the container.");
  if (ids.gtm && ids.metaPixel) w.push("The site loads the Meta Pixel itself. Do not also add a Meta Pixel tag inside the GTM container, or every event is sent twice.");
  for (const [env, value, ok] of [["NEXT_PUBLIC_GTM_ID", raw.gtm, ids.gtm], ["NEXT_PUBLIC_GA4_ID", raw.ga4, ids.ga4], ["NEXT_PUBLIC_META_PIXEL_ID", raw.metaPixel, ids.metaPixel]] as const) {
    if (value && !ok) w.push(`${env} is set but is not in the expected format, so the site ignores it.`);
  }
  const anyTag = Boolean(ids.gtm || ids.ga4 || ids.metaPixel);
  if (anyTag && !siteUrl.startsWith("https://")) w.push(`NEXT_PUBLIC_SITE_URL is ${siteUrl}, not an https production origin. Tracking IDs set here would also record test traffic.`);
  if (anyTag && nodeEnv !== "production") w.push("This server is not running in production mode, yet tracking IDs are configured.");
  return w;
}

/** Which destination receives an event: one only, so nothing is counted twice. */
export const eventDestination = (ids: TagIds): "gtm" | "ga4" | null => (ids.gtm ? "gtm" : ids.ga4 ? "ga4" : null);

// ---------------------------------------------------------------- effective configuration

export const TAG_FORMATS = { gtm: /^GTM-[A-Z0-9]{4,12}$/, ga4: /^G-[A-Z0-9]{4,15}$/, metaPixel: /^\d{6,20}$/ } as const;
const valid = (v: string | undefined | null, re: RegExp) => { const x = (v ?? "").trim().toUpperCase(); return re.test(x) ? x : null; };

/** Stored by an administrator (Setting "tracking"). Values left empty fall back to the build-time environment variables. */
export type TrackingSetting = { enabled?: boolean; gtmId?: string; ga4Id?: string };
export type TagSource = "admin" | "environment" | null;
export type ResolvedTracking = {
  enabled: boolean;
  /** What the website loads. All null when tracking is disabled. */
  ids: TagIds;
  /** What is configured, valid or not, and where it came from. */
  configured: { gtm: string; ga4: string; metaPixel: string };
  source: { gtm: TagSource; ga4: TagSource; metaPixel: TagSource };
  invalid: ("gtm" | "ga4" | "metaPixel")[];
};

export function resolveTracking(setting: TrackingSetting | null | undefined, env: { gtm?: string; ga4?: string; metaPixel?: string }): ResolvedTracking {
  const s = setting ?? {};
  const pick = (admin: string | undefined, fromEnv: string | undefined): [string, TagSource] => (admin?.trim() ? [admin.trim(), "admin"] : fromEnv?.trim() ? [fromEnv.trim(), "environment"] : ["", null]);
  const [gtm, gs] = pick(s.gtmId, env.gtm), [ga4, as] = pick(s.ga4Id, env.ga4), [metaPixel, ms] = pick(undefined, env.metaPixel);
  const found = { gtm: valid(gtm, TAG_FORMATS.gtm), ga4: valid(ga4, TAG_FORMATS.ga4), metaPixel: valid(metaPixel, TAG_FORMATS.metaPixel) };
  const invalid = (["gtm", "ga4", "metaPixel"] as const).filter((k) => ({ gtm, ga4, metaPixel })[k] && !found[k]);
  const enabled = s.enabled !== false;
  return { enabled, ids: enabled ? found : { gtm: null, ga4: null, metaPixel: null }, configured: { gtm, ga4, metaPixel }, source: { gtm: gs, ga4: as, metaPixel: ms }, invalid: [...invalid] };
}

export type TagStatus = "VERIFIED WORKING" | "INSTALLED — NOT VERIFIED" | "CONFIGURED" | "INVALID ID" | "DISABLED" | "CONFIGURATION REQUIRED" | "FAILED";

/**
 * Status of one tag. "VERIFIED WORKING" needs a real browser to have reported the tag loaded (after consent) within
 * the last 7 days; "INSTALLED — NOT VERIFIED" needs the live page to have been checked and found to carry the ID.
 */
export function tagStatus(o: { enabled: boolean; value: string; valid: boolean; check?: { ok: boolean; at: string } | null; seenAt?: string | null; now?: Date }): TagStatus {
  const now = o.now ?? new Date();
  if (!o.value) return "CONFIGURATION REQUIRED";
  if (!o.valid) return "INVALID ID";
  if (!o.enabled) return "DISABLED";
  if (o.seenAt && now.getTime() - new Date(o.seenAt).getTime() < 7 * 86_400_000) return "VERIFIED WORKING";
  if (o.check) return o.check.ok ? "INSTALLED — NOT VERIFIED" : "FAILED";
  return "CONFIGURED";
}

/** Measurement IDs a published GTM container sends to, read from its public gtm.js. */
export const containerDestinations = (js: string) => [...new Set(js.match(/\bG-[A-Z0-9]{4,15}\b/g) ?? [])];
