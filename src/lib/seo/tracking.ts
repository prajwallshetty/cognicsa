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
