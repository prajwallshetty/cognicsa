"use server";

import { revalidatePath } from "next/cache";
import { audit } from "@/lib/auth/session";
import { db } from "@/lib/prisma";
import { guard, str, type Res } from "@/lib/admin-action";
import { resolveAcademyUrl } from "@/lib/seo/optimizer";

export async function saveProposal(_p: Res, fd: FormData): Promise<Res> {
  return guard("seo.optimizer", async (u) => {
    const { path } = resolveAcademyUrl(str(fd, "path"));
    let n = 0;
    for (const field of ["title", "description"] as const) {
      const proposed = str(fd, field);
      if (!proposed || proposed === str(fd, `current_${field}`)) continue;
      await db().seoProposal.create({ data: { path, field, current: str(fd, `current_${field}`) || null, proposed, rationale: "From page optimizer", origin: "OPTIMIZER" } });
      n++;
    }
    if (!n) throw new Error("Change the title or description first.");
    await audit(u, "optimizer.propose", undefined, undefined, { path });
    revalidatePath("/admin/seo/optimizer");
    return `${n} proposal(s) saved. Approve them below to apply.`;
  });
}
