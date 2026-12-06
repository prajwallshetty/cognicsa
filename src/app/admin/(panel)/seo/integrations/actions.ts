"use server";

import { revalidatePath } from "next/cache";
import { audit } from "@/lib/auth/session";
import { guard, str, type Res } from "@/lib/admin-action";
import { removeSecret } from "@/lib/credentials";
import { saveSelection } from "@/lib/integrations/google/google";
import { runNow } from "@/lib/services/jobs/run-now";

const done = () => { revalidatePath("/admin/settings/integrations"); revalidatePath("/admin/dashboard"); };

export async function selectProperties(_p: Res, fd: FormData): Promise<Res> {
  return guard("settings.credentials", async (u) => {
    await saveSelection(str(fd, "gsc") || null, str(fd, "ga4") || null);
    await audit(u, "google.select");
    done();
    return "Properties saved. Run a sync to pull data.";
  });
}
export async function syncNow(_p: Res, fd: FormData): Promise<Res> {
  return guard("seo.keywords", async (u) => {
    const which = str(fd, "which");
    if (!["gsc_sync", "ga4_sync", "integration_health"].includes(which)) throw new Error("Unknown sync.");
    const r = await runNow(which);
    await audit(u, `sync.${which}`);
    done();
    return r;
  });
}
export async function disconnectGoogle(): Promise<Res> {
  return guard("settings.credentials", async (u) => { await removeSecret("google"); await audit(u, "google.disconnect"); done(); return "Google disconnected. Previously synced data is kept."; });
}
