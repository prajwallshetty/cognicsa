"use server";

import { revalidatePath } from "next/cache";
import { audit } from "@/lib/auth/session";
import { db } from "@/lib/prisma";
import { invalidate } from "@/lib/cache";
import { guard, str, type Res } from "@/lib/admin-action";
import { addSeeds, importStudentKeywords } from "@/lib/seo/keywords";
import { queueNow, runNow } from "@/lib/services/jobs/run-now";
import { archiveKeyword, restoreKeyword, seedStrategy } from "@/lib/seo/keyword-engine";

// Routine edits do not recompute the whole-catalogue analysis (it is cached 10 min and shows its timestamp); bulk operations do.
const done = (bulk = false) => { if (bulk) { invalidate("keywords"); revalidatePath("/admin/seo/keywords"); } }; // routine edits: no server re-render; the form refreshes the list after confirming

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
  return guard("seo.keywords", async (u) => { const r = await queueNow("keyword_discovery"); await audit(u, "keywords.discover"); done(true); return r; });
}
export async function planTopics(): Promise<Res> {
  return guard("seo.keywords", async (u) => { const r = await queueNow("content_recommendations"); await audit(u, "keywords.plan"); done(); return r; });
}
export async function mapPages(): Promise<Res> {
  return guard("seo.keywords", async () => { const r = await queueNow("keyword_page_mapping"); done(); return r; });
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

export async function loadStrategy(): Promise<Res> {
  return guard("seo.keywords", async (u) => { const n = await seedStrategy(); await audit(u, "keywords.strategy", undefined, undefined, { n }); done(true); return `${n} Cognicsa strategy seed(s) added. They are starting points, not search data.`; });
}
export async function maintain(): Promise<Res> {
  return guard("seo.keywords", async (u) => { const r = await queueNow("keyword_maintenance"); await audit(u, "keywords.maintain"); done(true); return r; });
}
export async function opportunities(): Promise<Res> {
  return guard("seo.keywords", async (u) => { const r = await queueNow("keyword_opportunities"); await audit(u, "keywords.opportunities"); done(true); return r; });
}
export async function archiveAction(_p: Res, fd: FormData): Promise<Res> {
  return guard("seo.keywords", async (u) => { const id = str(fd, "id"); await archiveKeyword(id, "Archived by an administrator"); await audit(u, "keyword.archive", "Keyword", id); invalidate("keywords"); done(); return "Archived. Its history is kept and it can be restored."; });
}
export async function restoreAction(_p: Res, fd: FormData): Promise<Res> {
  return guard("seo.keywords", async (u) => { const id = str(fd, "id"); await restoreKeyword(id); await audit(u, "keyword.restore", "Keyword", id); done(); return "Restored."; });
}

export async function importStudentSet(): Promise<Res> {
  return guard("seo.keywords", async (u) => {
    const r = await importStudentKeywords();
    await audit(u, "keywords.import", undefined, undefined, r);
    done(true);
    return `${r.added} added, ${r.updated} updated, ${r.unchanged} already imported. ${r.flagged} need verification before use. ${r.flaggedOlder ? `${r.flaggedOlder} older keyword(s) were also flagged. ` : ""}${r.enriched ? `${r.enriched} received provider metrics.` : "No provider metrics (none invented)."}`;
  });
}

/** An administrator confirms (or withdraws) that the offering behind a keyword is real. */
export async function setKeywordVerified(_p: Res, fd: FormData): Promise<Res> {
  return guard("seo.keywords", async (u) => {
    const verified = str(fd, "verified") === "1";
    const k = await db().keyword.update({ where: { id: str(fd, "id") }, data: { needsVerification: !verified, verifiedBy: verified ? u.email : null, verifiedAt: verified ? new Date() : null } });
    await audit(u, verified ? "keywords.verify" : "keywords.unverify", "Keyword", k.id, { term: k.term });
    done();
    return verified ? "Marked verified." : "Flagged for verification.";
  });
}
