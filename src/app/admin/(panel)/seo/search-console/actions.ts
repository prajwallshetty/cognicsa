"use server";

import { revalidatePath } from "next/cache";
import { audit } from "@/lib/auth/session";
import { guard, str, type Res } from "@/lib/admin-action";
import { throttle } from "@/lib/services/system/throttle";
import { inspectUrl, refreshSitemaps, submitSitemap } from "@/lib/integrations/google/google";

const done = () => revalidatePath("/admin/seo/search-console");

/** Reads Google's index information for one URL. This does NOT request indexing. */
export async function inspect(_p: Res, fd: FormData): Promise<Res> {
  return guard("seo.audit", async (u) => {
    throttle(`inspect:${u.id}`, 20, 60_000);
    const url = str(fd, "url");
    if (!url) throw new Error("Enter a URL.");
    const r = await inspectUrl(url, u.email);
    await audit(u, "gsc.inspect", "UrlInspection", r.id, { url });
    done();
    return `Google answered: ${r.verdict ?? "no verdict"}${r.coverageState ? ` — ${r.coverageState}` : ""}. This is a report of what Google knows; nothing was requested.`;
  });
}

export async function refreshSitemapList(): Promise<Res> {
  return guard("seo.audit", async (u) => {
    throttle(`sitemaps:${u.id}`, 10, 60_000);
    const s = await refreshSitemaps();
    await audit(u, "gsc.sitemaps.refresh");
    done();
    return `Google lists ${s.items.length} sitemap(s) for ${s.site}.`;
  });
}

export async function submitSitemapAction(_p: Res, fd: FormData): Promise<Res> {
  return guard("seo.audit", async (u) => {
    throttle(`submit:${u.id}`, 5, 60_000);
    const feed = str(fd, "sitemap");
    if (!feed) throw new Error("Enter the sitemap URL.");
    const r = await submitSitemap(feed);
    await audit(u, "gsc.sitemaps.submit", "Sitemap", feed, { confirmed: r.confirmed });
    done();
    return r.confirmed
      ? `Google confirms the submission (last submitted ${r.item?.lastSubmitted}). Processing happens later; see the status below.`
      : "Google accepted the request but has not yet reported a submission time for this sitemap. Refresh the list in a few minutes before relying on it.";
  });
}
