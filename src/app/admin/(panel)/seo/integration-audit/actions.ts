"use server";

import { revalidatePath } from "next/cache";
import { audit } from "@/lib/auth/session";
import { guard, type Res } from "@/lib/admin-action";
import { throttle } from "@/lib/services/system/throttle";
import { runIntegrationAudit } from "@/lib/services/system/integration-audit";

export async function runAuditNow(): Promise<Res> {
  return guard("seo.audit", async (u) => {
    throttle(`int-audit:${u.id}`, 3, 60_000);
    const r = await runIntegrationAudit();
    await audit(u, "integrations.audit", undefined, undefined, { rows: r.rows.length });
    revalidatePath("/admin/seo/integration-audit");
    const bad = r.rows.filter((x) => x.status === "failing").length;
    return `Checked ${r.rows.length} integrations live${bad ? `: ${bad} failing` : ""}.`;
  });
}
