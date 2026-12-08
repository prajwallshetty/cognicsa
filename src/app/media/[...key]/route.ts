import { createReadStream } from "node:fs";
import { Readable } from "node:stream";
import { db } from "@/lib/prisma";
import { statStored, storagePath } from "@/lib/cms/storage";

const SAFE = /^[\w./-]+$/;

/** Serves CMS media from the configured storage with ETag, long cache and Range support. ?w=480|960|1600 picks a WebP variant when one exists. */
export async function GET(req: Request, ctx: { params: Promise<{ key: string[] }> }) {
  const parts = (await ctx.params).key;
  const key = parts.join("/");
  if (!SAFE.test(key) || key.includes("..")) return new Response("Not found", { status: 404 });
  const url = new URL(req.url);
  const w = Number(url.searchParams.get("w"));
  let serve = key; let mime: string | null = null;
  if ([480, 960, 1600].includes(w)) {
    const v = `${key}.w${w}.webp`;
    if (await statStored(v)) { serve = v; mime = "image/webp"; }
  }
  const st = await statStored(serve);
  if (!st || !st.isFile()) return new Response("Not found", { status: 404 });
  if (!mime) {
    const m = await db().cmsMedia.findUnique({ where: { storageKey: key }, select: { mime: true } });
    if (!m) return new Response("Not found", { status: 404 });
    mime = m.mime;
  }
  const type: string = mime;
  const etag = `"${st.size.toString(16)}-${Math.floor(st.mtimeMs).toString(16)}"`;
  const headers: Record<string, string> = {
    "Content-Type": type, "ETag": etag, "Accept-Ranges": "bytes", "X-Content-Type-Options": "nosniff",
    "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
    ...(type === "image/svg+xml" ? { "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox" } : {}),
    ...(!/^(image|video)\//.test(type) ? { "Content-Disposition": "inline" } : {}),
  };
  if (req.headers.get("if-none-match") === etag) return new Response(null, { status: 304, headers });
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
  const path = storagePath(serve);
  if (range && (range[1] || range[2])) {
    const start = range[1] ? Number(range[1]) : Math.max(0, st.size - Number(range[2]));
    let end = range[1] && range[2] ? Number(range[2]) : st.size - 1;
    end = Math.min(end, st.size - 1);
    if (start > end || start >= st.size) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${st.size}` } });
    return new Response(Readable.toWeb(createReadStream(path, { start, end })) as ReadableStream, { status: 206, headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${st.size}`, "Content-Length": String(end - start + 1) } });
  }
  return new Response(Readable.toWeb(createReadStream(path)) as ReadableStream, { headers: { ...headers, "Content-Length": String(st.size) } });
}
