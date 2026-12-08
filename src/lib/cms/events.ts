import "server-only";
import { db } from "@/lib/prisma";

/**
 * The only coupling between the CMS and the SEO engine: an append-only outbox row describing what changed
 * (content type, id, public URL, publication status, time). The CMS never calls the SEO engine or any AI provider from a publish;
 * the SEO engine may read unconsumed rows (consumedAt IS NULL) through its own scheduled work and mark them consumed.
 */
export async function emitContentChange(contentType: string, contentId: string, url: string, status: string) {
  try { await db().cmsEvent.create({ data: { contentType, contentId, url, status } }); } catch { /* never block publishing on the outbox */ }
}
