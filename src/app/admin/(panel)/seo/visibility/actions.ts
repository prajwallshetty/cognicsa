"use server";

import { revalidatePath } from "next/cache";
import { audit } from "@/lib/auth/session";
import { guard, str, type Res } from "@/lib/admin-action";
import { throttle } from "@/lib/services/system/throttle";
import { runHostCheck, syncIndexing } from "@/lib/seo/indexing";

const done = () => revalidatePath("/admin/seo/visibility");

/** Asks Google about the important URLs that have no answer yet or whose answer is stale (or all of them with "force"). */
export async function inspectImportant(_p: Res, fd: FormData): Promise<Res> {
  return guard("seo.audit", async (u) => {
    throttle(`inspect-all:${u.id}`, 10, 60_000);
    const force = str(fd, "force") === "on";
    const r = await syncIndexing({ max: force ? 30 : 15, force, by: u.email });
    await audit(u, "visibility.inspect", "UrlInspection", undefined, r);
    done();
    if (r.stopped) return `Stopped early: ${r.stopped.replace(/\.+$/, "")}. ${r.inspected} URL(s) were inspected before that.`;
    return r.inspected ? `Google answered for ${r.inspected} URL(s)${r.failed ? `, ${r.failed} failed` : ""}${r.due > r.inspected ? `; ${r.due - r.inspected} more are due and will be done on the next run` : ""}.` : "Every important URL already has a recent answer from Google.";
  });
}

export async function checkHosts(): Promise<Res> {
  return guard("seo.audit", async (u) => {
    throttle(`hostcheck:${u.id}`, 6, 60_000);
    const r = await runHostCheck();
    await audit(u, "visibility.hostcheck", "Site", undefined, { problems: r.problems.length });
    done();
    return r.problems.length ? `${r.problems.length} problem(s) found. See the host and sitemap check below.` : "Host, sitemap and robots.txt are consistent.";
  });
}
