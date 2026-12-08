"use server";

import { revalidatePath, updateTag } from "next/cache";
import { audit } from "@/lib/auth/session";
import { db } from "@/lib/prisma";
import { guard, str, type Res } from "@/lib/admin-action";
import { queueNow } from "@/lib/services/jobs/run-now";

const done = () => { updateTag("links"); revalidatePath("/admin/seo/links"); };

export async function generateLinks(): Promise<Res> {
  return guard("seo.links", async (u) => { const r = await queueNow("link_suggestions"); await audit(u, "links.generate"); done(); return r; });
}

export async function decideLink(_p: Res, fd: FormData): Promise<Res> {
  return guard("seo.links", async (u) => {
    const id = str(fd, "id"), decision = str(fd, "decision");
    if (decision === "approve") {
      const anchor = str(fd, "anchor");
      if (anchor.length < 2) throw new Error("Anchor text is required.");
      const cur = await db().linkSuggestion.findUniqueOrThrow({ where: { id } });
      await db().linkSuggestion.update({ where: { id }, data: { anchor, status: "APPROVED", decidedBy: u.email } });
      void cur;
    } else if (decision === "reject") await db().linkSuggestion.update({ where: { id }, data: { status: "REJECTED", decidedBy: u.email } });
    else if (decision === "remove") await db().linkSuggestion.update({ where: { id }, data: { status: "REJECTED", decidedBy: u.email } });
    else throw new Error("Unknown decision.");
    await audit(u, `links.${decision}`, "LinkSuggestion", id);
    done();
    return decision === "approve" ? "Approved — the link is now live." : "Done.";
  });
}
