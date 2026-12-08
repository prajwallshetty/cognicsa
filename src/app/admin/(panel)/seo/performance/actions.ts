"use server";

import { revalidatePath } from "next/cache";
import { audit } from "@/lib/auth/session";
import { guard, str, type Res } from "@/lib/admin-action";
import { throttle } from "@/lib/services/system/throttle";
import { site } from "@/lib/site";
import { runPageSpeed } from "@/lib/seo/pagespeed";

/** Runs PageSpeed Insights for one URL of the website. */
export async function measure(_p: Res, fd: FormData): Promise<Res> {
  return guard("seo.audit", async (u) => {
    throttle(`psi:${u.id}`, 6, 60_000);
    const url = str(fd, "url") || `${site.url}/`;
    const strategy = str(fd, "strategy") === "desktop" ? "desktop" : "mobile";
    let parsed: URL;
    try { parsed = new URL(url); } catch { throw new Error("Enter a full URL, e.g. " + site.url + "/"); }
    if (parsed.origin !== new URL(site.url).origin) throw new Error(`Only pages of ${site.url} can be measured.`);
    const r = await runPageSpeed(url, strategy);
    await audit(u, "pagespeed.run", "PageSpeedRun", r.id, { url, strategy });
    revalidatePath("/admin/seo/performance");
    if (r.error) throw new Error(r.error);
    return `Measured ${url} (${strategy}): lab score ${r.score ?? "not reported"}${r.field ? `, field data from ${r.fieldScope === "URL" ? "this URL" : "the whole site"}` : ", no field data available for it"}.`;
  });
}
