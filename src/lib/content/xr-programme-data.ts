import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/lib/prisma";
import { safeRead } from "@/lib/cms/safe-read";
import { XR_ENTRY_TYPE, XR_SLUG, mergeXrContent, type XrContent } from "./xr-programme";

/**
 * The AR / VR / XR page content: the published CMS entry merged over the built-in defaults. Cached with the other
 * CMS entries and refreshed when an editor saves or publishes (tag "cms-entries"). Without a database, or with no
 * published entry, the defaults are served.
 */
export async function xrContent(): Promise<XrContent & { fromCms: boolean }> {
  "use cache";
  cacheTag("cms-entries");
  cacheLife("hours");
  const data = await safeRead("programme entry", null, async () => {
    const r = await db().cmsEntry.findFirst({ where: { type: XR_ENTRY_TYPE, slug: XR_SLUG, status: "PUBLISHED" }, select: { data: true } });
    return (r?.data as Record<string, unknown> | undefined) ?? null;
  });
  return { ...mergeXrContent(data), fromCms: Boolean(data) };
}
