"use server";

import { audit } from "@/lib/auth/session";
import { db } from "@/lib/prisma";
import { guard, str, type Res } from "@/lib/admin-action";
import { runNow } from "@/lib/services/jobs/run-now";
import { bust } from "@/lib/services/growth/cache";
import { ga4Realtime } from "@/lib/integrations/google/google";

/** Pulls fresh GA4 + Search Console reports (optionally a longer back-fill) through the normal job queue. */
export async function syncNow(_p: Res, fd: FormData): Promise<Res> {
  return guard("analytics.manage", async (u) => {
    const days = Math.min(480, Math.max(1, Number(str(fd, "days")) || 28));
    const out: string[] = [];
    for (const type of ["ga4_sync", "gsc_sync"]) {
      try { out.push(`${type === "ga4_sync" ? "GA4" : "Search Console"}: ${await runNow(type, { days })}`); } catch (e) { out.push(`${type === "ga4_sync" ? "GA4" : "Search Console"} failed: ${e instanceof Error ? e.message : String(e)}`); }
    }
    await audit(u, "analytics.sync", "Integration", "ga4+gsc", { days });
    bust("analytics");
    if (out.every((o) => /failed/.test(o))) throw new Error(out.join(" · "));
    return out.join(" · ");
  });
}

/** Live GA4 Realtime snapshot. Nothing is simulated: an error is returned as an error. */
export async function fetchLive(): Promise<Res> {
  return guard("analytics.view", async () => ({ ok: "live", data: await ga4Realtime() }));
}

export async function updateLeadStatus(_p: Res, fd: FormData): Promise<Res> {
  return guard("analytics.manage", async (u) => {
    const status = str(fd, "status"), ref = str(fd, "ref").toUpperCase();
    if (!["NEW", "COUNSELLING", "QUALIFIED", "REGISTERED", "ADMITTED", "LOST"].includes(status)) throw new Error("Unknown status.");
    const n = await db().lead.updateMany({ where: { ref }, data: { status } });
    if (!n.count) throw new Error(`No enquiry ${ref}.`);
    await audit(u, "growth.lead.status", "Lead", ref, { status });
    bust("analytics");
    return `${ref} → ${status}`;
  });
}
