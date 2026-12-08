import "server-only";
import { randomBytes } from "node:crypto";
import { after } from "next/server";
import { db } from "@/lib/prisma";
import { readStored, putFile, removeStored, statStored } from "./storage";
import { safeFilename, sniffUpload, type MediaKind } from "./rules";
import { sanitizeSvg } from "./sanitize";

export const WIDTHS = [480, 960, 1600] as const;
export const mediaUrl = (key: string) => `/media/${key}`;

export type Uploaded = { id: string; url: string; kind: MediaKind };

async function imageInfo(buf: Buffer) {
  try {
    const sharp = (await import("sharp")).default;
    const m = await sharp(buf, { animated: false }).metadata();
    return { width: m.width ?? null, height: m.height ?? null };
  } catch { return { width: null, height: null }; }
}

/** Responsive WebP variants, generated after the response so an upload never waits for them. */
async function makeVariants(id: string, key: string, width: number | null) {
  try {
    const sharp = (await import("sharp")).default;
    const src = await readStored(key);
    const made: number[] = [];
    for (const w of WIDTHS) {
      if (width && w >= width) continue;
      await putFile(`${key}.w${w}.webp`, await sharp(src).rotate().resize({ width: w, withoutEnlargement: true }).webp({ quality: 78 }).toBuffer());
      made.push(w);
    }
    await db().cmsMedia.update({ where: { id }, data: { variants: made } });
  } catch { /* the original is still served */ }
}

const OPTIMISABLE = new Set(["jpg", "jpeg", "png", "webp"]);

export async function storeUpload(file: { name: string; data: Buffer }, opts: { folder?: string; category?: string; by?: string; alt?: string; caption?: string }): Promise<{ ok: true; media: Uploaded } | { ok: false; error: string }> {
  const sniff = sniffUpload(file.name, new Uint8Array(file.data.subarray(0, 2048)), file.data.length);
  if (!sniff.ok) return sniff;
  let data = file.data;
  if (sniff.ext === "svg") {
    const clean = sanitizeSvg(data.toString("utf8"));
    if (!clean) return { ok: false, error: "That SVG could not be read as a valid, safe SVG." };
    data = Buffer.from(clean, "utf8");
  }
  const now = new Date();
  const key = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}/${randomBytes(4).toString("hex")}-${safeFilename(file.name)}`;
  await putFile(key, data);
  const dims = sniff.kind === "image" && sniff.ext !== "svg" ? await imageInfo(data) : { width: null, height: null };
  const row = await db().cmsMedia.create({ data: { folder: (opts.folder ?? "").replace(/[^a-z0-9/_-]/gi, "").slice(0, 60), category: opts.category?.slice(0, 40) || null, filename: file.name.slice(0, 120), storageKey: key, mime: sniff.mime, kind: sniff.kind, size: data.length, width: dims.width, height: dims.height, alt: opts.alt?.slice(0, 200) || null, caption: opts.caption?.slice(0, 300) || null, createdBy: opts.by } });
  if (OPTIMISABLE.has(sniff.ext)) after(() => makeVariants(row.id, key, dims.width));
  return { ok: true, media: { id: row.id, url: mediaUrl(key), kind: sniff.kind } };
}

/** Replaces a file's content while keeping its URL, so existing references never break. The new file must be the same type. */
export async function replaceUpload(id: string, file: { name: string; data: Buffer }): Promise<{ ok: true } | { ok: false; error: string }> {
  const m = await db().cmsMedia.findUnique({ where: { id } });
  if (!m) return { ok: false, error: "Media not found." };
  const sniff = sniffUpload(file.name, new Uint8Array(file.data.subarray(0, 2048)), file.data.length);
  if (!sniff.ok) return sniff;
  const oldExt = m.storageKey.split(".").pop();
  if (sniff.ext !== oldExt) return { ok: false, error: `Replace with a .${oldExt} file so existing links keep working (or upload a new file).` };
  let data = file.data;
  if (sniff.ext === "svg") { const clean = sanitizeSvg(data.toString("utf8")); if (!clean) return { ok: false, error: "That SVG could not be read as a valid, safe SVG." }; data = Buffer.from(clean, "utf8"); }
  await putFile(m.storageKey, data);
  for (const w of (m.variants as number[] | null) ?? []) await removeStored(`${m.storageKey}.w${w}.webp`);
  const dims = sniff.kind === "image" && sniff.ext !== "svg" ? await imageInfo(data) : { width: null, height: null };
  await db().cmsMedia.update({ where: { id }, data: { size: data.length, width: dims.width, height: dims.height, variants: [], filename: file.name.slice(0, 120) } });
  if (OPTIMISABLE.has(sniff.ext)) after(() => makeVariants(id, m.storageKey, dims.width));
  return { ok: true };
}

export type Usage = { type: "page" | "entry" | "setting" | "article"; id: string; label: string }[];

/** Where a media file is referenced. Searches the stored content for its URL (published and draft). */
export async function mediaUsage(key: string): Promise<Usage> {
  const needle = `%${mediaUrl(key).replace(/[\\%_]/g, "\\$&")}%`;
  const [pages, entries, settings, articles] = await Promise.all([
    db().$queryRaw<{ id: string; title: string }[]>`SELECT id, title FROM "CmsPage" WHERE "sections"::text LIKE ${needle} OR "published"::text LIKE ${needle} OR "ogImage" LIKE ${needle} LIMIT 20`,
    db().$queryRaw<{ id: string; title: string }[]>`SELECT id, title FROM "CmsEntry" WHERE "data"::text LIKE ${needle} LIMIT 20`,
    db().$queryRaw<{ key: string }[]>`SELECT key FROM "Setting" WHERE key LIKE 'cms_%' AND value::text LIKE ${needle} LIMIT 5`,
    db().$queryRaw<{ id: string; title: string }[]>`SELECT id, title FROM "Article" WHERE "sections"::text LIKE ${needle} OR intro LIKE ${needle} LIMIT 20`,
  ]);
  return [
    ...pages.map((p) => ({ type: "page" as const, id: p.id, label: p.title })),
    ...entries.map((p) => ({ type: "entry" as const, id: p.id, label: p.title })),
    ...settings.map((s) => ({ type: "setting" as const, id: s.key, label: "Website settings" })),
    ...articles.map((a) => ({ type: "article" as const, id: a.id, label: a.title })),
  ];
}

export async function deleteMedia(id: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const m = await db().cmsMedia.findUnique({ where: { id } });
  if (!m) return { ok: false, error: "Media not found." };
  const used = await mediaUsage(m.storageKey);
  if (used.length) return { ok: false, error: `In use by ${used.slice(0, 3).map((u) => `${u.type} “${u.label}”`).join(", ")}${used.length > 3 ? ` and ${used.length - 3} more` : ""}. Remove it there first.` };
  await removeStored(m.storageKey);
  for (const w of (m.variants as number[] | null) ?? []) await removeStored(`${m.storageKey}.w${w}.webp`);
  await db().cmsMedia.delete({ where: { id } });
  return { ok: true };
}

export async function storageUsage() {
  const a = await db().cmsMedia.aggregate({ _sum: { size: true }, _count: true });
  return { files: a._count, bytes: a._sum.size ?? 0 };
}
export { statStored };
