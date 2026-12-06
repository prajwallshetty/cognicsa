"use server";

import { revalidatePath, updateTag } from "next/cache";
import { audit } from "@/lib/auth/session";
import { db } from "@/lib/prisma";
import { guard, str, type Res } from "@/lib/admin-action";
import { applyOverride } from "@/lib/seo/optimizer";

/** Approve (optionally with edited text) and apply a proposed title/description to the public site. */
export async function approveProposal(_p: Res, fd: FormData): Promise<Res> {
  return guard("seo.optimizer", async (u) => {
    const p = await db().seoProposal.findUniqueOrThrow({ where: { id: str(fd, "id") } });
    if (p.status !== "PENDING") throw new Error("This proposal has already been decided.");
    const proposed = str(fd, "proposed") || p.proposed;
    if (p.field !== "title" && p.field !== "description") throw new Error("Unsupported field.");
    await applyOverride(p.path, { [p.field]: proposed }, u.email);
    await db().seoProposal.update({ where: { id: p.id }, data: { proposed, status: "APPLIED", decidedBy: u.email, decidedAt: new Date() } });
    updateTag("seo-overrides");
    await audit(u, "seo.proposal.apply", "SeoProposal", p.id, { path: p.path, field: p.field });
    revalidatePath("/admin/seo/optimizer"); revalidatePath("/admin/seo/audit");
    return "Applied to the live site.";
  });
}

export async function rejectProposal(_p: Res, fd: FormData): Promise<Res> {
  return guard("seo.optimizer", async (u) => {
    await db().seoProposal.update({ where: { id: str(fd, "id") }, data: { status: "REJECTED", decidedBy: u.email, decidedAt: new Date() } });
    await audit(u, "seo.proposal.reject", "SeoProposal", str(fd, "id"));
    revalidatePath("/admin/seo/optimizer"); revalidatePath("/admin/seo/audit");
    return "Rejected.";
  });
}

export async function revertOverride(_p: Res, fd: FormData): Promise<Res> {
  return guard("seo.optimizer", async (u) => {
    await db().pageOverride.delete({ where: { path: str(fd, "path") } });
    updateTag("seo-overrides");
    await audit(u, "seo.override.revert", "PageOverride", str(fd, "path"));
    revalidatePath("/admin/seo/optimizer");
    return "Reverted to the page's built-in metadata.";
  });
}
