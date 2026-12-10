import "server-only";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Media storage driver. The project has no object-storage integration, so the default driver is a directory on disk
 * (CMS_MEDIA_DIR, default ./.cms-media). Files are never stored in PostgreSQL. In production mount a persistent volume at
 * CMS_MEDIA_DIR (a container or serverless filesystem without one loses uploads on restart).
 */
export const mediaDir = () => path.resolve(/*turbopackIgnore: true*/ process.env.CMS_MEDIA_DIR || path.join(/*turbopackIgnore: true*/ process.cwd(), ".cms-media"));

function resolveKey(key: string) {
  const root = mediaDir();
  const p = path.resolve(/*turbopackIgnore: true*/ root, key);
  if (!p.startsWith(root + path.sep) || key.includes("\0")) throw new Error("Invalid media key.");
  return p;
}

export async function putFile(key: string, data: Buffer) {
  const p = resolveKey(key);
  await mkdir(path.dirname(p), { recursive: true });
  await writeFile(p, data);
}
export async function readStored(key: string) { return readFile(resolveKey(key)); }
export async function statStored(key: string) { try { return await stat(resolveKey(key)); } catch { return null; } }
export async function removeStored(key: string) { await rm(resolveKey(key), { force: true }); }
export const storagePath = resolveKey;
