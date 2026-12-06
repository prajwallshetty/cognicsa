"use server";

import { revalidatePath } from "next/cache";
import { audit } from "@/lib/auth/session";
import { guard, type Res } from "@/lib/admin-action";
import { runNow } from "@/lib/services/jobs/run-now";

export async function startCrawl(): Promise<Res> {
  return guard("seo.audit", async (u) => {
    const r = await runNow("site_crawl");
    await audit(u, "audit.crawl");
    revalidatePath("/admin/seo/audit");
    return r;
  });
}
