import { currentUser, audit } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { db } from "@/lib/prisma";
import { storeUpload, mediaUrl } from "@/lib/cms/media";
import { LIMITS } from "@/lib/cms/rules";

const json = (b: unknown, status = 200) => Response.json(b, { status, headers: { "Cache-Control": "no-store" } });

/** Paginated media listing for the picker/library. Never returns the whole library. */
export async function GET(req: Request) {
  const u = await currentUser();
  if (!u || !can(u.role, "cms.view")) return json({ error: "Not allowed" }, 403);
  const sp = new URL(req.url).searchParams;
  const take = 24, page = Math.max(1, Number(sp.get("page")) || 1);
  const q = (sp.get("q") ?? "").trim().slice(0, 80), kind = sp.get("kind") ?? "", folder = sp.get("folder");
  const where = { ...(kind && ["image", "video", "document"].includes(kind) ? { kind } : {}), ...(folder != null && folder !== "" ? { folder } : {}), ...(q ? { OR: [{ filename: { contains: q, mode: "insensitive" as const } }, { alt: { contains: q, mode: "insensitive" as const } }] } : {}) };
  const [rows, total] = await Promise.all([
    db().cmsMedia.findMany({ where, orderBy: { createdAt: "desc" }, take, skip: (page - 1) * take, select: { id: true, filename: true, storageKey: true, mime: true, kind: true, alt: true, width: true, height: true, size: true, folder: true, createdAt: true } }),
    db().cmsMedia.count({ where }),
  ]);
  return json({ total, page, pages: Math.ceil(total / take), items: rows.map((r) => ({ ...r, url: mediaUrl(r.storageKey) })) });
}

/** Multipart upload. Authenticated, role-checked, same-origin only (CSRF), size/MIME validated in storeUpload. */
export async function POST(req: Request) {
  const u = await currentUser();
  if (!u || !can(u.role, "cms.media")) return json({ error: "Not allowed" }, 403);
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) return json({ error: "Cross-origin upload refused" }, 403);
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > LIMITS.video + 1_000_000) return json({ error: "File too large." }, 413);
  const fd = await req.formData().catch(() => null);
  const f = fd?.get("file");
  if (!(f instanceof File)) return json({ error: "No file received." }, 400);
  const r = await storeUpload({ name: f.name, data: Buffer.from(await f.arrayBuffer()) }, { folder: String(fd?.get("folder") ?? ""), alt: String(fd?.get("alt") ?? "").slice(0, 200), by: u.email });
  if (!r.ok) return json({ error: r.error }, 400);
  await audit(u, "cms.media.upload", "CmsMedia", r.media.id);
  return json({ ok: true, ...r.media });
}
