/** Pure CMS rules: slugs, upload type sniffing, revision comparison, spam heuristics. No database, no React. */

// ---------- slugs ----------
/** First path segments owned by the application; a CMS page may never take one of these as its top-level slug. */
export const RESERVED_TOP = new Set(["admin", "api", "media", "_next", "sitemap.xml", "robots.txt", "icon.png", "apple-icon.png", "opengraph-image", "favicon.ico", "cms-preview"]);

export function normalizeSlug(input: string): string {
  return String(input ?? "").toLowerCase().replace(/\\/g, "/").split("/").map((s) => s.trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")).filter(Boolean).slice(0, 4).join("/").slice(0, 120);
}

/** `existingPaths`: every public path the application already serves (hardcoded routes, blog). Returns an error message or null. */
export function slugProblem(slug: string, existingPaths: Iterable<string>): string | null {
  if (!slug) return "Enter a URL slug.";
  const first = slug.split("/")[0];
  if (RESERVED_TOP.has(first)) return `"${first}" is reserved by the application.`;
  const set = new Set(existingPaths);
  if (set.has(`/${slug}`)) return `/${slug} is already a page on the website. Existing pages are migrated one at a time, only after approval.`;
  if (slug === "blog" || slug.startsWith("blog/")) return "The /blog section is managed under Blog.";
  return null;
}

// ---------- uploads ----------
export type MediaKind = "image" | "video" | "document";
export const LIMITS: Record<MediaKind, number> = { image: 10 * 1024 * 1024, video: 100 * 1024 * 1024, document: 15 * 1024 * 1024 };
const EXT: Record<string, { mime: string; kind: MediaKind }> = {
  jpg: { mime: "image/jpeg", kind: "image" }, jpeg: { mime: "image/jpeg", kind: "image" }, png: { mime: "image/png", kind: "image" }, webp: { mime: "image/webp", kind: "image" },
  gif: { mime: "image/gif", kind: "image" }, svg: { mime: "image/svg+xml", kind: "image" }, mp4: { mime: "video/mp4", kind: "video" }, pdf: { mime: "application/pdf", kind: "document" },
  docx: { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", kind: "document" }, xlsx: { mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", kind: "document" },
  pptx: { mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation", kind: "document" }, txt: { mime: "text/plain", kind: "document" }, csv: { mime: "text/csv", kind: "document" },
};
export const extOf = (name: string) => (name.split(".").pop() ?? "").toLowerCase();
export const ALLOWED_EXTENSIONS = Object.keys(EXT);

/** Checks the file's real content (magic bytes) against its extension. Returns the canonical type or an error. */
export function sniffUpload(name: string, head: Uint8Array, size: number): { ok: true; ext: string; mime: string; kind: MediaKind } | { ok: false; error: string } {
  const ext = extOf(name);
  const info = EXT[ext];
  if (!info) return { ok: false, error: `.${ext || "?"} files are not allowed. Allowed: ${ALLOWED_EXTENSIONS.join(", ")}.` };
  if (size <= 0) return { ok: false, error: "The file is empty." };
  if (size > LIMITS[info.kind]) return { ok: false, error: `${info.kind === "video" ? "Videos" : info.kind === "image" ? "Images" : "Documents"} can be at most ${Math.round(LIMITS[info.kind] / 1048576)} MB.` };
  const b = (i: number) => head[i] ?? 0;
  const ascii = (from: number, to: number) => String.fromCharCode(...Array.from(head.slice(from, to)));
  const ok =
    ext === "jpg" || ext === "jpeg" ? b(0) === 0xff && b(1) === 0xd8 && b(2) === 0xff
    : ext === "png" ? ascii(1, 4) === "PNG" && b(0) === 0x89
    : ext === "gif" ? ascii(0, 4) === "GIF8"
    : ext === "webp" ? ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP"
    : ext === "pdf" ? ascii(0, 5) === "%PDF-"
    : ext === "mp4" ? ascii(4, 8) === "ftyp"
    : ext === "svg" ? /<svg[\s>]/i.test(new TextDecoder().decode(head.slice(0, 2048))) || /^\s*<\?xml/i.test(new TextDecoder().decode(head.slice(0, 64)))
    : ext === "docx" || ext === "xlsx" || ext === "pptx" ? ascii(0, 2) === "PK"
    : ext === "txt" || ext === "csv" ? !head.slice(0, 1024).includes(0)
    : false;
  return ok ? { ok: true, ext, mime: info.mime, kind: info.kind } : { ok: false, error: `The file's content does not match its .${ext} extension.` };
}

export const safeFilename = (name: string) => {
  const ext = extOf(name);
  const base = name.slice(0, name.length - (ext ? ext.length + 1 : 0)).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "file";
  return `${base}.${ext}`;
};

// ---------- revision comparison ----------
export type Snapshot = { title?: string; slug?: string; description?: string | null; metaTitle?: string | null; status?: string; visibility?: string; parentId?: string | null; ogImage?: string | null; sections?: { id: string; type: string; data: unknown; hidden?: boolean; layout?: unknown }[] };
export type Change = { field: string; before: string; after: string };

const show = (v: unknown) => (v == null || v === "" ? "—" : typeof v === "string" ? v : JSON.stringify(v));

export function diffSnapshots(a: Snapshot, b: Snapshot): Change[] {
  const out: Change[] = [];
  for (const k of ["title", "slug", "description", "metaTitle", "status", "visibility", "parentId", "ogImage"] as const) if ((a[k] ?? null) !== (b[k] ?? null)) out.push({ field: k, before: show(a[k]), after: show(b[k]) });
  const am = new Map((a.sections ?? []).map((s) => [s.id, s])), bm = new Map((b.sections ?? []).map((s) => [s.id, s]));
  for (const [id, s] of bm) {
    const p = am.get(id);
    if (!p) out.push({ field: `section ${s.type}`, before: "—", after: "added" });
    else if (JSON.stringify([p.data, p.hidden, p.layout]) !== JSON.stringify([s.data, s.hidden, s.layout])) out.push({ field: `section ${s.type}`, before: "previous content", after: "edited" });
  }
  for (const [id, s] of am) if (!bm.has(id)) out.push({ field: `section ${s.type}`, before: "present", after: "removed" });
  const order = (x: Snapshot) => (x.sections ?? []).map((s) => s.id).filter((id) => am.has(id) && bm.has(id)).join(",");
  if (order(a) !== order(b)) out.push({ field: "section order", before: "previous order", after: "reordered" });
  return out;
}

// ---------- spam heuristics (form submissions) ----------
export function spamScore(values: string[], honeypot: string): number {
  if (honeypot.trim()) return 100;
  const text = values.join(" ");
  let score = 0;
  const links = (text.match(/https?:\/\//gi) ?? []).length;
  if (links >= 3) score += 50; else if (links === 2) score += 20;
  if (/(viagra|casino|crypto\s*invest|loan offer|seo services|backlinks?|click here|buy now|work from home)/i.test(text)) score += 40;
  if (/(.)\1{9,}/.test(text)) score += 20;
  if (values.some((v) => v.length > 0 && v === v.toUpperCase() && v.length > 30 && /[A-Z]/.test(v))) score += 10;
  return Math.min(100, score);
}

export const readMinutes = (html: string) => Math.max(1, Math.round(html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length / 200));
