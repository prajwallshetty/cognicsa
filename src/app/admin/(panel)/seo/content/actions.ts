"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { audit, type AdminUser } from "@/lib/auth/session";
import { db } from "@/lib/prisma";
import { guard, str, type Res } from "@/lib/admin-action";
import { categories, slugify } from "@/lib/blog/types";
import { offerings } from "@/lib/seo/catalogue";
import { generateArticle, publishArticle, readMinutes, structuredDataFor } from "@/lib/seo/content";
import { faqsToText, textToFaqs, textToSections } from "@/lib/seo/article-text";
import { announcePublished, regenerateSection } from "@/lib/blog-engine/engine";
import { contentHash } from "@/lib/blog-engine/rules";

void faqsToText;
const refresh = (id?: string) => { revalidatePath("/admin/seo/content"); if (id) revalidatePath(`/admin/seo/content/${id}`); };

async function snapshot(id: string, user: AdminUser, note: string) {
  const a = await db().article.findUniqueOrThrow({ where: { id } });
  const last = await db().articleRevision.findFirst({ where: { articleId: id }, orderBy: { version: "desc" } });
  const { qualityReport: _q, structuredData: _s, ...snap } = a;
  void _q; void _s;
  await db().articleRevision.create({ data: { articleId: id, version: (last?.version ?? 0) + 1, snapshot: JSON.parse(JSON.stringify(snap)), note, authorEmail: user.email } });
}

export async function draftFromPlan(_p: Res, fd: FormData): Promise<Res> {
  return guard("content.generate", async (u) => {
    const a = await generateArticle(str(fd, "planId"));
    await audit(u, "article.generate", "Article", a.id);
    refresh();
    redirect(`/admin/seo/content/${a.id}`);
  });
}

export async function createManual(_p: Res, fd: FormData): Promise<Res> {
  return guard("content.edit", async (u) => {
    const title = str(fd, "title");
    if (title.length < 8) throw new Error("Enter a title.");
    let slug = slugify(title), n = 1;
    while (await db().article.findUnique({ where: { slug } })) slug = `${slugify(title)}-${++n}`;
    const a = await db().article.create({ data: { slug, title, description: "", category: categories[0].slug, intro: "", sections: [], courseSlug: offerings[0].slug, status: "DRAFT", source: "MANUAL", assigneeId: u.id } });
    await snapshot(a.id, u, "Created");
    await audit(u, "article.create", "Article", a.id);
    redirect(`/admin/seo/content/${a.id}`);
  });
}

export async function saveArticle(_p: Res, fd: FormData): Promise<Res> {
  return guard("content.edit", async (u) => {
    const id = str(fd, "id");
    const cur = await db().article.findUniqueOrThrow({ where: { id } });
    if (cur.status === "PUBLISHED" && u.role === "EDITOR") throw new Error("Editors cannot change published articles.");
    const sections = textToSections(String(fd.get("body") ?? ""));
    const faqs = textToFaqs(String(fd.get("faqs") ?? ""));
    const title = str(fd, "title"), description = str(fd, "description"), metaTitle = str(fd, "metaTitle");
    if (title.length < 8) throw new Error("Title is too short.");
    if (metaTitle.length > 65) throw new Error("SEO title must be 65 characters or fewer.");
    if (description.length > 200) throw new Error("Description must be 200 characters or fewer.");
    const category = str(fd, "category"), courseSlug = str(fd, "courseSlug");
    if (!categories.some((c) => c.slug === category)) throw new Error("Choose a category.");
    if (!offerings.some((o) => o.slug === courseSlug)) throw new Error("Choose a related page.");
    const shape = { title, description, intro: str(fd, "intro"), sections, faqs };
    const imageUrl = str(fd, "imageUrl"), imageCredit = str(fd, "imageCredit");
    // Own-site images only: nothing is hotlinked from another website.
    if (imageUrl && !/^\/(?!\/)[\w\-./]+\.(png|jpe?g|webp|avif|svg)$/i.test(imageUrl) && !/^\/media\/[\w\-./]+$/.test(imageUrl)) throw new Error("The image must be a file hosted on this website (a path starting with /).");
    if (imageUrl && (!imageCredit || !str(fd, "imageAlt"))) throw new Error("Add the image credit (source and licence) and alt text.");
    const a = await db().article.update({
      where: { id },
      data: { title, metaTitle: metaTitle || null, description, intro: shape.intro, sections: sections as never, faqs: faqs as never, category, courseSlug, targetKeyword: str(fd, "targetKeyword") || null, tags: str(fd, "tags").split(",").map((t) => t.trim()).filter(Boolean).slice(0, 8), imageUrl: imageUrl || null, imageCredit: imageCredit || null, imagePrompt: str(fd, "imagePrompt") || null, imageAlt: str(fd, "imageAlt") || null, readMinutes: readMinutes(shape) },
    });
    await db().article.update({ where: { id }, data: { structuredData: structuredDataFor(a.slug, shape, "Cognicsa Team", a.publishedAt ?? new Date()) as never } });
    await snapshot(id, u, str(fd, "note") || "Edited");
    await audit(u, "article.edit", "Article", id);
    if (a.status === "PUBLISHED") { updateTag("posts"); updateTag("links"); }
    refresh(id);
    return "Saved as a new revision.";
  });
}

export async function assign(_p: Res, fd: FormData): Promise<Res> {
  return guard("content.generate", async (u) => {
    const id = str(fd, "id"), to = str(fd, "assigneeId");
    await db().article.update({ where: { id }, data: { assigneeId: to || null } });
    await audit(u, "article.assign", "Article", id, { to });
    refresh(id);
    return "Assignment updated.";
  });
}

type Action = "submit" | "approve" | "schedule" | "reject" | "publish" | "unpublish" | "archive" | "restore";
export async function transition(_p: Res, fd: FormData): Promise<Res> {
  const action = str(fd, "action") as Action;
  const cap = action === "submit" ? "content.edit" : "content.publish";
  return guard(cap, async (u) => {
    const id = str(fd, "id");
    const a = await db().article.findUniqueOrThrow({ where: { id } });
    if (action === "submit") await db().article.update({ where: { id }, data: { status: "IN_REVIEW", rejectionNote: null } });
    else if (action === "approve") { if (a.status !== "IN_REVIEW") throw new Error("Only articles in review can be approved."); await db().article.update({ where: { id }, data: { status: "APPROVED", reviewedBy: u.name, approvedHash: contentHash(a) } }); }
    else if (action === "schedule") {
      if (!["IN_REVIEW", "APPROVED"].includes(a.status)) throw new Error("Only articles in review or approved can be scheduled.");
      const when = new Date(`${str(fd, "when")}+05:30`); // the field is entered in India time
      if (Number.isNaN(when.getTime()) || when <= new Date()) throw new Error("Choose a future date and time.");
      if ((a.qualityReport as { passed?: boolean } | null)?.passed === false) throw new Error("This draft failed quality checks, so it cannot be published automatically.");
      await db().article.update({ where: { id }, data: { status: "APPROVED", reviewedBy: u.name, approvedHash: contentHash(a), scheduledFor: when } });
    }
    else if (action === "reject") { const note = str(fd, "note"); if (!note) throw new Error("Add a note explaining what to change."); await db().article.update({ where: { id }, data: { status: "REJECTED", rejectionNote: note, approvedHash: null, scheduledFor: null } }); }
    else if (action === "publish") {
      if (!["IN_REVIEW", "APPROVED"].includes(a.status)) throw new Error("Only approved articles can be published.");
      const q = a.qualityReport as { passed?: boolean } | null;
      if (q && q.passed === false && str(fd, "override") !== "1") throw new Error("This draft failed automated quality checks. Fix the issues, or tick “publish despite failed checks”.");
      await publishArticle(id, u.name);
      if (a.source === "AI") await announcePublished(a.slug);
    } else if (action === "unpublish") { await db().article.update({ where: { id }, data: { status: "DRAFT", approvedHash: null, scheduledFor: null } }); updateTag("posts"); updateTag("links"); }
    // Archiving keeps the article and its history but takes it off the site; restoring returns it as a draft.
    else if (action === "archive") { await db().article.update({ where: { id }, data: { status: "ARCHIVED", approvedHash: null, scheduledFor: null } }); if (a.status === "PUBLISHED") { updateTag("posts"); updateTag("links"); } }
    else if (action === "restore") { if (a.status !== "ARCHIVED") throw new Error("Only archived articles can be restored."); await db().article.update({ where: { id }, data: { status: "DRAFT" } }); }
    else throw new Error("Unknown action.");
    await snapshot(id, u, action);
    await audit(u, `article.${action}`, "Article", id);
    refresh(id);
    return { submit: "Submitted for review.", approve: "Approved. Publish when ready.", schedule: "Approved and scheduled.", reject: "Sent back with your note.", publish: "Published — it is live on the site.", unpublish: "Unpublished and removed from the site.", archive: "Archived. It is off the site and kept with its history.", restore: "Restored as a draft." }[action];
  });
}

export async function regenerate(_p: Res, fd: FormData): Promise<Res> {
  return guard("content.generate", async (u) => {
    const id = str(fd, "id");
    const q = await regenerateSection(id, Number(str(fd, "section")), str(fd, "instruction"), u.email);
    await audit(u, "article.regenerate", "Article", id);
    refresh(id);
    return `Section rewritten. Quality ${q.score}/100 — review and approve again.`;
  });
}

export async function saveWeeklyDrafts(_p: Res, fd: FormData): Promise<Res> {
  return guard("settings.automation", async (u) => {
    const n = Number(str(fd, "weeklyDrafts"));
    if (!Number.isInteger(n) || n < 0 || n > 10) throw new Error("Enter a whole number from 0 to 10.");
    await db().setting.upsert({ where: { key: "seo" }, create: { key: "seo", value: { weeklyDrafts: n } }, update: { value: { weeklyDrafts: n } } });
    await audit(u, "seo.weeklyDrafts", undefined, undefined, { n });
    refresh();
    return `Weekly drafts set to ${n}.`;
  });
}

/** Permanently deletes an article that is not live (draft, rejected or archived). Its revisions go with it; a research topic that produced it is kept. */
export async function deleteArticle(_p: Res, fd: FormData): Promise<Res> {
  let done = false;
  const r = await guard("content.publish", async (u) => {
    const id = str(fd, "id");
    const a = await db().article.findUniqueOrThrow({ where: { id }, select: { status: true, slug: true, title: true } });
    if (!["DRAFT", "REJECTED", "ARCHIVED"].includes(a.status)) throw new Error("Unpublish or archive the article before deleting it.");
    await db().blogTopic.updateMany({ where: { articleId: id }, data: { articleId: null, status: "RESEARCHED", note: `Article "${a.title.slice(0, 80)}" was deleted.` } });
    await db().article.delete({ where: { id } });
    await audit(u, "article.delete", "Article", id, { slug: a.slug, title: a.title });
    refresh();
    done = true;
    return "Deleted.";
  });
  if (done) redirect("/admin/cms/blog");
  return r;
}
