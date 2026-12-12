import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db, hasDb } from "@/lib/prisma";
import { resolveTracking, type ResolvedTracking, type TrackingSetting } from "@/lib/seo/tracking";

const env = () => ({ gtm: process.env.NEXT_PUBLIC_GTM_ID, ga4: process.env.NEXT_PUBLIC_GA4_ID, metaPixel: process.env.NEXT_PUBLIC_META_PIXEL_ID });

export async function trackingSetting(): Promise<TrackingSetting | null> {
  if (!hasDb) return null;
  return ((await db().setting.findUnique({ where: { key: "tracking" } }))?.value ?? null) as TrackingSetting | null;
}

/**
 * The tags the public website loads: the administrator's setting first, then the build-time variables. Cached and
 * invalidated with the "tracking" tag when the setting changes. Never throws: without a database the variables apply.
 */
export async function trackingConfig(): Promise<ResolvedTracking> {
  "use cache";
  cacheTag("tracking");
  cacheLife("minutes");
  try {
    return resolveTracking(await trackingSetting(), env());
  } catch (e) {
    console.error("[tracking] could not read the tracking setting:", e instanceof Error ? e.message.split("\n").pop() : e);
    return resolveTracking(null, env());
  }
}

export const trackingConfigUncached = async () => resolveTracking(await trackingSetting(), env());
