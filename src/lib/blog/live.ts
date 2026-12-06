import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db, hasDb } from "@/lib/prisma";

const quiet = (where: string, e: unknown) => console.error(`[seo] ${where}:`, e instanceof Error ? e.message.split("\n").filter(Boolean).pop() : e);

export type Override = { title?: string; description?: string };

/** Approved SEO title/description for a page. Never throws; null when there is none or the database is unavailable. */
export async function pageOverride(path: string): Promise<Override | null> {
  "use cache";
  cacheTag("seo-overrides");
  cacheLife("minutes");
  if (!hasDb) return null;
  try {
    const r = await db().pageOverride.findUnique({ where: { path } });
    return r && (r.title || r.description) ? { title: r.title ?? undefined, description: r.description ?? undefined } : null;
  } catch (e) {
    quiet("could not read page overrides", e);
    return null;
  }
}

export type ApprovedLink = { toPath: string; anchor: string };

export async function approvedLinks(fromPath: string): Promise<ApprovedLink[]> {
  "use cache";
  cacheTag("links");
  cacheLife("minutes");
  if (!hasDb) return [];
  try {
    const rows = await db().linkSuggestion.findMany({ where: { fromPath, status: { in: ["APPROVED", "APPLIED"] } } });
    return rows.map((r) => ({ toPath: r.toPath, anchor: r.anchor }));
  } catch (e) {
    quiet("could not read approved links", e);
    return [];
  }
}
