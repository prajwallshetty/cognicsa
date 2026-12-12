import "server-only";
import { cacheLife, cacheTag, updateTag } from "next/cache";
import { db } from "@/lib/prisma";
import { can } from "@/lib/auth/permissions";
import { claimProblems, entryDef, type EntryTypeDef } from "./entry-types";
import { normalizeSlug } from "./rules";
import { sanitizeHtml } from "./sanitize";
import { safeUrl, validateSections, type Field } from "./sections";
import { emitContentChange } from "./events";
import type { Actor } from "./pages";
import { safeRead } from "./safe-read";
import { coursePath, servicePath } from "./live-content";
import { programmes } from "@/lib/content/programmes";

const fail = (m: string): never => { throw new Error(m); };

// Reuse the section field cleaner by wrapping fields in a throwaway "section".
const cleanData = (fields: Field[], data: unknown) => cleanWith(fields, data);
const clip = (v: unknown, n: number) => String(v ?? "").replace(/\u0000/g, "").slice(0, n);
function cleanWith(fields: Field[], v: unknown): Record<string, unknown> {
  const src = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const f of fields) {
    const x = src[f.key];
    out[f.key] =
      f.type === "text" || f.type === "textarea" ? clip(x, f.max ?? 2000)
      : f.type === "html" ? sanitizeHtml(clip(x, f.max ?? 30000))
      : f.type === "url" ? safeUrl(x)
      : f.type === "image" ? (/^(\/media\/[\w/.\-]+|\/[\w/.\-]+|https:\/\/[^\s<>"']+)$/.test(String(x ?? "").trim()) ? String(x).trim().slice(0, 500) : "")
      : f.type === "select" ? (f.options?.includes(String(x)) ? String(x) : f.options?.[0] ?? "")
      : f.type === "number" ? Math.max(0, Math.min(1000, Math.round(Number(x) || 0)))
      : f.type === "bool" ? x === true || x === "true"
      : (Array.isArray(x) ? x : []).slice(0, f.max ?? 30).map((it) => cleanWith(f.fields ?? [], it));
  }
  return out;
}

export type EntryInput = { title: string; slug?: string; data: unknown; sortOrder?: number };

function textOf(data: unknown): string { return JSON.stringify(data).replace(/<[^>]+>/g, " "); }

function prepare(def: EntryTypeDef, input: EntryInput) {
  const title = clip(input.title, 160).trim() || fail(`Enter a ${def.titleLabel.toLowerCase()}.`);
  const slug = normalizeSlug(input.slug || title).replace(/\//g, "-") || fail("Enter a slug.");
  let data: Record<string, unknown>;
  if (def.type === "reusable") {
    const v = validateSections((input.data as { sections?: unknown })?.sections ?? [], sanitizeHtml);
    if (!v.ok) return fail(v.error);
    data = { sections: v.sections };
  } else data = cleanData(def.fields, input.data);
  return { title, slug, data, sortOrder: Math.max(0, Math.min(9999, Math.round(Number(input.sortOrder) || 0))) };
}

export async function saveEntry(a: Actor, type: string, id: string | null, input: EntryInput) {
  const def = entryDef(type) ?? fail("Unknown content type.");
  const c = prepare(def!, input);
  const clash = await db().cmsEntry.findFirst({ where: { type, slug: c.slug, ...(id ? { id: { not: id } } : {}) }, select: { id: true } });
  if (clash) fail(`Another ${def!.label.toLowerCase()} already uses the slug "${c.slug}".`);
  if (!id) {
    const row = await db().cmsEntry.create({ data: { type, ...c, data: c.data as never, updatedBy: a.email } });
    await db().cmsRevision.create({ data: { kind: "entry", targetId: row.id, version: 1, snapshot: { title: c.title, slug: c.slug, data: c.data } as never, changes: [{ field: "entry", before: "—", after: "created" }] as never, status: "DRAFT", authorEmail: a.email, note: "Created" } });
    updateTag("cms-entries");
    return row;
  }
  const cur = await db().cmsEntry.findUnique({ where: { id } });
  if (!cur || cur.type !== type) return fail("Not found.");
  const before = { title: cur.title, slug: cur.slug, ...(cur.data as object) } as Record<string, unknown>;
  const after = { title: c.title, slug: c.slug, ...c.data } as Record<string, unknown>;
  const changes = Object.keys({ ...before, ...after }).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k])).map((k) => ({ field: k, before: JSON.stringify(before[k] ?? "—").slice(0, 120), after: JSON.stringify(after[k] ?? "—").slice(0, 120) }));
  if (!changes.length && c.sortOrder === cur.sortOrder) return cur;
  const version = cur.version + 1;
  // Structured entries have no separate draft copy: editing a published entry updates it immediately, and every change is versioned.
  const row = await db().cmsEntry.update({ where: { id }, data: { ...c, data: c.data as never, version, updatedBy: a.email, status: cur.status === "PUBLISHED" ? "PUBLISHED" : cur.status } });
  await db().cmsRevision.create({ data: { kind: "entry", targetId: id, version, snapshot: { title: c.title, slug: c.slug, data: c.data } as never, changes: changes as never, status: row.status, authorEmail: a.email } });
  updateTag("cms-entries");
  if (row.status === "PUBLISHED") await emitContentChange(type, id, entryUrl(type, row.slug), "PUBLISHED");
  return row;
}

/** Where an entry appears on the site: services and courses have their own pages; other types appear inside page sections. */
export const entryUrl = (type: string, slug: string) =>
  type === "service" ? servicePath(slug) : type === "course" ? coursePath(slug, programmes.find((p) => p.slug === slug)) : `/#cms-${type}-${slug}`;

export async function setEntryStatus(a: Actor, id: string, to: "PUBLISHED" | "DRAFT" | "ARCHIVED") {
  if (!can(a.role, "cms.publish")) fail("Only a Content Manager or Super Admin can publish, unpublish or archive.");
  const cur = await db().cmsEntry.findUnique({ where: { id } });
  if (!cur) return fail("Not found.");
  const def = entryDef(cur.type)!;
  if (to === "PUBLISHED") {
    const d = cur.data as Record<string, unknown>;
    if (def.needsApproval && d[def.needsApproval.key] !== "yes") fail(`Confirm “${def.needsApproval.label}” before publishing.`);
    if (cur.type === "programme") {
      const claims = claimProblems(textOf(d));
      if (claims.length) fail(`This programme text contains ${claims.join(" and ")}. Remove it before publishing.`);
    }
    if (cur.type === "course") {
      if (d.fee && d.feeApproved !== "yes") fail("A fee is entered but not approved for publication. Approve it or clear the field.");
      const claims = claimProblems(textOf(d));
      if (claims.length) fail(`This course text contains ${claims.join(" and ")}. Remove it, or publish it only after it is verified and the wording is changed to something you can substantiate.`);
    }
    if (cur.type === "reusable" && !Array.isArray((cur.data as { sections?: unknown }).sections)) fail("This block has no sections.");
  }
  const version = cur.version + 1;
  const row = await db().cmsEntry.update({ where: { id }, data: { status: to, version, updatedBy: a.email } });
  await db().cmsRevision.create({ data: { kind: "entry", targetId: id, version, snapshot: { title: row.title, slug: row.slug, data: row.data } as never, changes: [{ field: "status", before: cur.status, after: to }] as never, status: to, authorEmail: a.email } });
  updateTag("cms-entries");
  await emitContentChange(cur.type, id, entryUrl(cur.type, cur.slug), to);
  return row;
}

/** Pages that embed this reusable block (draft or published). */
export async function reusableUsage(id: string) {
  const needle = `%${id}%`;
  return db().$queryRaw<{ id: string; title: string; status: string }[]>`SELECT id, title, status FROM "CmsPage" WHERE "sections"::text LIKE ${needle} OR "published"::text LIKE ${needle} ORDER BY title LIMIT 50`;
}

export async function deleteEntry(a: Actor, id: string) {
  if (!can(a.role, "cms.publish")) fail("Only a Content Manager or Super Admin can delete content.");
  const cur = await db().cmsEntry.findUnique({ where: { id } });
  if (!cur) return fail("Not found.");
  if (cur.status === "PUBLISHED") fail("Unpublish it before deleting.");
  if (cur.type === "reusable") { const u = await reusableUsage(id); if (u.length) fail(`This block is used on ${u.length} page(s): ${u.slice(0, 3).map((p) => p.title).join(", ")}. Remove it there first.`); }
  await db().cmsEntry.delete({ where: { id } });
  await db().cmsRevision.deleteMany({ where: { kind: "entry", targetId: id } });
  updateTag("cms-entries");
}

export async function listEntries(type: string, opts: { q?: string; status?: string; page?: number; take?: number } = {}) {
  const take = opts.take ?? 25;
  const where = { type, ...(opts.status ? { status: opts.status } : {}), ...(opts.q ? { OR: [{ title: { contains: opts.q, mode: "insensitive" as const } }, { slug: { contains: opts.q, mode: "insensitive" as const } }] } : {}) };
  const [rows, total] = await Promise.all([
    db().cmsEntry.findMany({ where, orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }], take, skip: ((opts.page ?? 1) - 1) * take, select: { id: true, slug: true, title: true, status: true, sortOrder: true, updatedAt: true, version: true, data: type === "course" } }),
    db().cmsEntry.count({ where }),
  ]);
  return { rows, total, take };
}

/** Published entries for the public site (cached, tag-invalidated). */
export async function publicEntries(type: string, opts: { limit?: number; category?: string } = {}) {
  "use cache";
  cacheTag("cms-entries");
  cacheLife("minutes");
  return safeRead("entries", [], async () => {
    const rows = await db().cmsEntry.findMany({ where: { type, status: "PUBLISHED" }, orderBy: [{ sortOrder: "asc" }, { title: "asc" }], take: Math.min(opts.limit || 24, 100) });
    const mapped = rows.map((r) => ({ id: r.id, slug: r.slug, title: r.title, data: r.data as Record<string, unknown> }));
    return opts.category ? mapped.filter((r) => r.data.category === opts.category) : mapped;
  });
}

export async function publicEntry(id: string) {
  "use cache";
  cacheTag("cms-entries");
  cacheLife("minutes");
  return safeRead("entry", null, async () => {
    const r = await db().cmsEntry.findFirst({ where: { id, status: "PUBLISHED" } });
    return r ? { id: r.id, slug: r.slug, title: r.title, data: r.data as Record<string, unknown> } : null;
  });
}
