"use server";

import { revalidatePath, updateTag } from "next/cache";
import { audit } from "@/lib/auth/session";
import { db } from "@/lib/prisma";
import { guard, str, type Res } from "@/lib/admin-action";
import { absoluteUrl } from "@/lib/seo";
import { TAG_FORMATS, containerDestinations, type TrackingSetting } from "@/lib/seo/tracking";
import { trackingConfigUncached } from "@/lib/tracking-config";

export type TrackingCheck = {
  at: string;
  page: { url: string; ok: boolean; status: number | null; error?: string };
  gtm: { id: string; inPage: boolean; published: boolean; destinations: string[]; error?: string } | null;
  ga4: { id: string; inPage: boolean } | null;
};

export async function saveTracking(_p: Res, fd: FormData): Promise<Res> {
  return guard("settings.credentials", async (u) => {
    const gtmId = str(fd, "gtmId").toUpperCase(), ga4Id = str(fd, "ga4Id").toUpperCase();
    if (gtmId && !TAG_FORMATS.gtm.test(gtmId)) throw new Error("The GTM container ID must look like GTM-XXXXXXX.");
    if (ga4Id && !TAG_FORMATS.ga4.test(ga4Id)) throw new Error("The GA4 Measurement ID must look like G-XXXXXXXXXX (a GTM-… ID is a container, not a GA4 ID).");
    const value: TrackingSetting = { enabled: fd.get("enabled") === "on", gtmId, ga4Id };
    await db().setting.upsert({ where: { key: "tracking" }, create: { key: "tracking", value: value as never }, update: { value: value as never } });
    // A changed configuration has not been seen working yet.
    await db().setting.deleteMany({ where: { key: { in: ["tracking_check", "tracking_seen"] } } });
    updateTag("tracking");
    await audit(u, "tracking.save", "Setting", "tracking", { enabled: value.enabled, gtmId, ga4Id });
    revalidatePath("/admin/seo/tracking");
    return value.enabled ? "Saved. Pages pick up the change within a minute; then run “Check the live site”." : "Saved. Tracking is switched off on the website.";
  });
}

export async function checkLiveSite(): Promise<Res> {
  return guard("seo.audit", async (u) => {
    const cfg = await trackingConfigUncached();
    const url = absoluteUrl("/");
    const check: TrackingCheck = { at: new Date().toISOString(), page: { url, ok: false, status: null }, gtm: null, ga4: null };
    let html = "";
    try {
      const r = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(20_000), headers: { "User-Agent": "CognicsaTrackingCheck/1.0" } });
      html = await r.text();
      check.page = { url, ok: r.ok, status: r.status };
    } catch (e) {
      check.page.error = e instanceof Error ? e.message : String(e);
    }
    if (cfg.ids.gtm) {
      const g: NonNullable<TrackingCheck["gtm"]> = { id: cfg.ids.gtm, inPage: html.includes(cfg.ids.gtm), published: false, destinations: [] };
      try {
        const r = await fetch(`https://www.googletagmanager.com/gtm.js?id=${cfg.ids.gtm}`, { cache: "no-store", signal: AbortSignal.timeout(20_000) });
        g.published = r.ok;
        if (r.ok) g.destinations = containerDestinations(await r.text());
        else g.error = `Google returned HTTP ${r.status}: the container may not be published.`;
      } catch (e) {
        g.error = e instanceof Error ? e.message : String(e);
      }
      check.gtm = g;
    }
    if (cfg.ids.ga4) check.ga4 = { id: cfg.ids.ga4, inPage: html.includes(cfg.ids.ga4) };
    await db().setting.upsert({ where: { key: "tracking_check" }, create: { key: "tracking_check", value: check as never }, update: { value: check as never } });
    await audit(u, "tracking.check");
    revalidatePath("/admin/seo/tracking");
    return check.page.ok ? "Checked the live site." : `The live site could not be read: ${check.page.error ?? `HTTP ${check.page.status}`}.`;
  });
}
