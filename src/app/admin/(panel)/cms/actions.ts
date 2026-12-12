"use server";

import { redirect } from "next/navigation";
import { revalidatePath, updateTag } from "next/cache";
import { audit } from "@/lib/auth/session";
import { guard, str, type Res } from "@/lib/admin-action";
import { db } from "@/lib/prisma";
import type { Role } from "@/lib/auth/permissions";
import * as pages from "@/lib/cms/pages";
import * as entries from "@/lib/cms/entries";
import * as menus from "@/lib/cms/menus";
import * as forms from "@/lib/cms/forms";
import { saveCmsSettings } from "@/lib/cms/settings";
import { deleteMedia, replaceUpload } from "@/lib/cms/media";
import { SUBMISSION_STATUSES } from "@/lib/cms/form-rules";
import { capabilities } from "@/lib/content/technologies";
import { programmes } from "@/lib/content/programmes";
import { capabilityToEntry, programmeToEntry } from "@/lib/cms/live-content";
import { XR_ENTRY_TYPE, XR_SLUG, xrDefaults, xrDefaultsAsEntryData } from "@/lib/content/xr-programme";

type U = { email: string; role: string; id: string };
const actor = (u: U) => ({ email: u.email, role: u.role as Role });
const refresh = (p = "/admin/cms") => revalidatePath(p);

// ---------- pages (called directly from the editor with plain objects)
export async function createPageAction(_p: Res, fd: FormData): Promise<Res> {
  let id = "";
  const r = await guard("cms.edit", async (u) => {
    const row = await pages.createPage(actor(u), { title: str(fd, "title"), slug: str(fd, "slug"), description: str(fd, "description"), parentId: str(fd, "parentId") || null, visibility: str(fd, "visibility") || "PUBLIC", sections: [] });
    await audit(u, "cms.page.create", "CmsPage", row.id, { slug: row.slug });
    id = row.id; return "Created.";
  });
  if (r?.ok) redirect(`/admin/cms/pages/${id}`);
  return r;
}

export async function savePageAction(id: string, input: pages.PageInput, version: number): Promise<Res> {
  return guard("cms.edit", async (u) => {
    const row = await pages.savePage(actor(u), id, input, version);
    await audit(u, "cms.page.save", "CmsPage", id, { version: row.version });
    refresh("/admin/cms/pages");
    return { ok: "Draft saved.", data: { version: row.version, slug: row.slug } };
  });
}

export async function transitionAction(id: string, t: "submit" | "reject" | "publish" | "schedule" | "unpublish" | "archive" | "restore", opts: { scheduledAt?: string; note?: string } = {}): Promise<Res> {
  const cap = t === "submit" ? "cms.edit" : "cms.publish";
  return guard(cap, async (u) => {
    const at = opts.scheduledAt ? new Date(opts.scheduledAt) : undefined;
    if (t === "schedule" && (!at || Number.isNaN(at.getTime()))) throw new Error("Choose a valid date and time.");
    const row = await pages.transitionPage(actor(u), id, t, { scheduledAt: at, note: opts.note });
    await audit(u, `cms.page.${t}`, "CmsPage", id, { slug: row.slug });
    refresh("/admin/cms/pages");
    return { ok: `Page ${t === "submit" ? "sent for review" : t === "reject" ? "returned to draft" : t === "publish" ? "published" : t === "schedule" ? "scheduled" : t === "unpublish" ? "unpublished" : t === "archive" ? "archived" : "restored to draft"}.`, data: { status: row.status, version: row.version } };
  });
}

export async function restoreRevisionAction(id: string, version: number): Promise<Res> {
  return guard("cms.edit", async (u) => {
    const row = await pages.restoreRevision(actor(u), id, version);
    await audit(u, "cms.page.restore-version", "CmsPage", id, { from: version });
    refresh("/admin/cms/pages");
    return { ok: `Version ${version} restored as a new draft version.`, data: { version: row.version } };
  });
}

export async function duplicatePageAction(fd: FormData): Promise<void> {
  let id = "";
  await guard("cms.edit", async (u) => { const row = await pages.duplicatePage(actor(u), str(fd, "id")); id = row.id; await audit(u, "cms.page.duplicate", "CmsPage", row.id); return "ok"; });
  if (id) redirect(`/admin/cms/pages/${id}`);
}

export async function deletePageAction(_p: Res, fd: FormData): Promise<Res> {
  return guard("cms.publish", async (u) => { await pages.deletePage(actor(u), str(fd, "id")); await audit(u, "cms.page.delete", "CmsPage", str(fd, "id")); refresh("/admin/cms/pages"); return "Page deleted."; });
}

// ---------- structured content
export async function saveEntryAction(type: string, id: string | null, input: entries.EntryInput): Promise<Res> {
  return guard("cms.edit", async (u) => {
    const row = await entries.saveEntry(actor(u), type, id, input);
    await audit(u, "cms.entry.save", "CmsEntry", row.id, { type });
    refresh(`/admin/cms/${type}`);
    return { ok: "Saved.", data: { id: row.id } };
  });
}
/** Creates the AR / VR / XR programme entry as a draft, pre-filled with the text the website shows today. */
export async function createXrEntryAction(): Promise<void> {
  let id = "";
  const r = await guard("cms.edit", async (u) => {
    const existing = await db().cmsEntry.findFirst({ where: { type: XR_ENTRY_TYPE, slug: XR_SLUG }, select: { id: true } });
    if (existing) { id = existing.id; return "Already exists."; }
    const row = await entries.saveEntry(actor(u), XR_ENTRY_TYPE, null, { title: xrDefaults.title, slug: XR_SLUG, data: xrDefaultsAsEntryData() });
    await audit(u, "cms.entry.save", "CmsEntry", row.id, { type: XR_ENTRY_TYPE, from: "website defaults" });
    id = row.id; return "Created.";
  });
  if (r?.ok && id) redirect(`/admin/cms/${XR_ENTRY_TYPE}/${id}`);
}
export async function entryStatusAction(id: string, to: "PUBLISHED" | "DRAFT" | "ARCHIVED", type: string): Promise<Res> {
  return guard("cms.publish", async (u) => { await entries.setEntryStatus(actor(u), id, to); await audit(u, `cms.entry.${to.toLowerCase()}`, "CmsEntry", id); refresh(`/admin/cms/${type}`); return to === "PUBLISHED" ? "Published." : to === "ARCHIVED" ? "Archived." : "Moved to draft."; });
}
export async function deleteEntryAction(id: string, type: string): Promise<Res> {
  return guard("cms.publish", async (u) => { await entries.deleteEntry(actor(u), id); await audit(u, "cms.entry.delete", "CmsEntry", id); refresh(`/admin/cms/${type}`); return "Deleted."; });
}

/**
 * Copies the website's built-in services or courses into the CMS as drafts, so they can be edited there. Nothing on the
 * site changes until an entry is published, and a published copy renders exactly like the built-in page. Entries whose
 * slug already exists are left alone, so running it twice creates no duplicates.
 */
export async function importBuiltInAction(_p: Res, fd: FormData): Promise<Res> {
  const type = str(fd, "type");
  return guard("cms.edit", async (u) => {
    const items = type === "service" ? capabilities.map(capabilityToEntry) : type === "course" ? programmes.map(programmeToEntry) : null;
    if (!items) throw new Error("Only services and courses can be imported.");
    const have = new Set((await db().cmsEntry.findMany({ where: { type, slug: { in: items.map((i) => i.slug) } }, select: { slug: true } })).map((r) => r.slug));
    const todo = items.map((it, i) => ({ ...it, sortOrder: (i + 1) * 10 })).filter((it) => !have.has(it.slug));
    for (const it of todo) await entries.saveEntry(actor(u), type, null, it);
    await audit(u, "cms.entry.import", "CmsEntry", type, { imported: todo.map((t) => t.slug), skipped: [...have] });
    refresh(`/admin/cms/${type}`);
    if (!todo.length) return "Everything is already in the CMS. Nothing was imported.";
    return `Imported ${todo.length} as draft${todo.length === 1 ? "" : "s"}${have.size ? ` (${have.size} already existed and were left unchanged)` : ""}. The live pages are unchanged until you publish an entry.`;
  });
}

// ---------- menus
export async function saveMenuAction(id: string | null, input: { name: string; location: string; items: unknown }): Promise<Res> {
  return guard("cms.edit", async (u) => { const m = await menus.saveMenu(actor(u), id, input); await audit(u, "cms.menu.save", "CmsMenu", m.id); refresh("/admin/cms/navigation"); return { ok: "Menu saved.", data: { id: m.id } }; });
}
export async function menuActiveAction(id: string, active: boolean): Promise<Res> {
  return guard("cms.publish", async (u) => { await menus.setMenuActive(actor(u), id, active); await audit(u, active ? "cms.menu.activate" : "cms.menu.deactivate", "CmsMenu", id); refresh("/admin/cms/navigation"); return active ? "Menu is now live on the site." : "Menu deactivated — the built-in navigation is shown again."; });
}
export async function deleteMenuAction(id: string): Promise<Res> {
  return guard("cms.publish", async (u) => { await menus.deleteMenu(actor(u), id); await audit(u, "cms.menu.delete", "CmsMenu", id); refresh("/admin/cms/navigation"); return "Menu deleted."; });
}

// ---------- forms and submissions
export async function saveFormAction(id: string | null, input: forms.FormInput): Promise<Res> {
  return guard("cms.forms", async (u) => { const f = await forms.saveForm(actor(u), id, input); await audit(u, "cms.form.save", "CmsForm", f.id); refresh("/admin/cms/forms"); return { ok: "Form saved.", data: { id: f.id } }; });
}
export async function updateSubmissionAction(_p: Res, fd: FormData): Promise<Res> {
  return guard("cms.submissions", async (u) => {
    const status = str(fd, "status");
    if (status && !(SUBMISSION_STATUSES as readonly string[]).includes(status)) throw new Error("Invalid status.");
    await forms.updateSubmission(actor(u), str(fd, "id"), { status: status || undefined, assigneeEmail: fd.has("assignee") ? str(fd, "assignee") : undefined, notes: fd.has("notes") ? str(fd, "notes") : undefined });
    await audit(u, "cms.submission.update", "CmsSubmission", str(fd, "id"), { status });
    refresh("/admin/cms/submissions");
    return "Updated.";
  });
}

// ---------- settings
export async function saveSettingsAction(raw: unknown): Promise<Res> {
  return guard("cms.settings", async (u) => { await saveCmsSettings(raw); await audit(u, "cms.settings.save", "Setting", "cms_site"); refresh("/admin/cms/settings"); return "Settings saved."; });
}

// ---------- media
export async function updateMediaAction(_p: Res, fd: FormData): Promise<Res> {
  return guard("cms.media", async (u) => {
    const id = str(fd, "id");
    await db().cmsMedia.update({ where: { id }, data: { alt: str(fd, "alt").slice(0, 200) || null, caption: str(fd, "caption").slice(0, 300) || null, folder: str(fd, "folder").replace(/[^a-z0-9/_-]/gi, "").slice(0, 60) } });
    await audit(u, "cms.media.update", "CmsMedia", id); updateTag("cms-media"); refresh("/admin/cms/media");
    return "Saved.";
  });
}
export async function deleteMediaAction(_p: Res, fd: FormData): Promise<Res> {
  return guard("cms.media", async (u) => {
    const r = await deleteMedia(str(fd, "id"));
    if (!r.ok) throw new Error(r.error);
    await audit(u, "cms.media.delete", "CmsMedia", str(fd, "id")); updateTag("cms-media"); refresh("/admin/cms/media");
    return "Deleted.";
  });
}
export async function replaceMediaAction(_p: Res, fd: FormData): Promise<Res> {
  return guard("cms.media", async (u) => {
    const f = fd.get("file");
    if (!(f instanceof File) || !f.size) throw new Error("Choose a file.");
    const r = await replaceUpload(str(fd, "id"), { name: f.name, data: Buffer.from(await f.arrayBuffer()) });
    if (!r.ok) throw new Error(r.error);
    await audit(u, "cms.media.replace", "CmsMedia", str(fd, "id")); updateTag("cms-media"); refresh("/admin/cms/media");
    return "File replaced — every place that uses it now shows the new file.";
  });
}

export async function compareRevisionsAction(id: string, a: number, b: number): Promise<Res> {
  return guard("cms.view", async () => {
    const rows = await db().cmsRevision.findMany({ where: { kind: "page", targetId: id, version: { in: [a, b] } }, select: { version: true, snapshot: true } });
    const x = rows.find((r) => r.version === a), y = rows.find((r) => r.version === b);
    if (!x || !y) throw new Error("One of those versions no longer exists.");
    const { diffSnapshots } = await import("@/lib/cms/rules");
    return { ok: "ok", data: diffSnapshots(x.snapshot as never, y.snapshot as never) };
  });
}
