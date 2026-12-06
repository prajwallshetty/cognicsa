"use server";

import { revalidatePath } from "next/cache";
import { audit } from "@/lib/auth/session";
import { db } from "@/lib/prisma";
import { guard, str, type Res } from "@/lib/admin-action";
import { addSeeds, suggestForPages } from "@/lib/seo/keywords";
import { runNow } from "@/lib/services/jobs/run-now";

const done = () => revalidatePath("/admin/seo/keywords");

export async function addSeedKeywords(_p: Res, fd: FormData): Promise<Res> {
  return guard("seo.keywords", async (u) => {
    const terms = str(fd, "terms").split(/[\n,]/).map((t) => t.trim()).filter(Boolean);
    if (!terms.length) throw new Error("Enter at least one keyword.");
    const n = await addSeeds(terms);
    await audit(u, "keywords.seed", undefined, undefined, { n });
    done();
    return `${n} seed keyword(s) saved.`;
  });
}

export async function discover(): Promise<Res> {
  return guard("seo.keywords", async (u) => { const r = await runNow("keyword_discovery"); await audit(u, "keywords.discover"); done(); return r; });
}
export async function planTopics(): Promise<Res> {
  return guard("seo.keywords", async (u) => { const r = await runNow("content_recommendations"); await audit(u, "keywords.plan"); done(); return r; });
}
export async function mapPages(): Promise<Res> {
  return guard("seo.keywords", async () => { const n = await suggestForPages(); done(); return `${n} keyword(s) mapped to existing pages.`; });
}
export async function setKeywordStatus(_p: Res, fd: FormData): Promise<Res> {
  return guard("seo.keywords", async () => {
    const status = str(fd, "status");
    if (!["NEW", "TARGETED", "IGNORED"].includes(status)) throw new Error("Invalid status.");
    await db().keyword.update({ where: { id: str(fd, "id") }, data: { status } });
    done();
    return "Updated.";
  });
}
export async function skipPlan(_p: Res, fd: FormData): Promise<Res> {
  return guard("seo.keywords", async () => { await db().contentPlan.update({ where: { id: str(fd, "id") }, data: { status: "SKIPPED" } }); done(); return "Skipped."; });
}

export async function scoreAll(): Promise<Res> {
  return guard("seo.keywords", async (u) => { const r = await runNow("keyword_scoring"); await audit(u, "keywords.score"); done(); return r; });
}
