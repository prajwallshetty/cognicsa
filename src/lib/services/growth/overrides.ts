import "server-only";
import { db } from "@/lib/prisma";
import { bust } from "./cache";

export type Eff = { title: string | null; description: string | null };

export async function currentOverride(path: string): Promise<Eff> {
  const r = await db().pageOverride.findUnique({ where: { path } });
  return { title: r?.title ?? null, description: r?.description ?? null };
}

/**
 * Sets (string) or clears (null) the title/description override for a page and records the previous state
 * in OverrideRevision, so every change can be audited and rolled back. Omitted fields are left untouched.
 */
export async function setOverride(path: string, v: { title?: string | null; description?: string | null }, by: string, note: string) {
  if (v.title && v.title.length > 120) throw new Error("Title is too long (max 120 characters).");
  if (v.description && v.description.length > 320) throw new Error("Description is too long (max 320 characters).");
  const prev = await currentOverride(path);
  await db().overrideRevision.create({ data: { path, title: prev.title, description: prev.description, by, note } });
  const next = { title: v.title === undefined ? prev.title : v.title, description: v.description === undefined ? prev.description : v.description };
  if (!next.title && !next.description) await db().pageOverride.deleteMany({ where: { path } });
  else await db().pageOverride.upsert({ where: { path }, create: { path, title: next.title, description: next.description, updatedBy: by }, update: { title: next.title, description: next.description, updatedBy: by } });
  bust("seo-overrides");
}
