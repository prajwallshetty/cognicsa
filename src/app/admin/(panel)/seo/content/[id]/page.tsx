import { notFound } from "next/navigation";
import { requirePage } from "@/lib/auth/session";
import { db } from "@/lib/prisma";
import { can, type Role } from "@/lib/auth/permissions";
import { categories } from "@/lib/academy/content/blog-types";
import { courses } from "@/lib/academy/content/courses";
import { faqsToText, sectionsToText } from "@/lib/seo/article-text";
import type { Section } from "@/lib/academy/content/blog-types";
import type { QualityReport } from "@/lib/seo/quality";
import { absoluteUrl } from "@/lib/academy/site";
import { ActionForm, Submit } from "@/components/admin/forms";
import { Badge, PageTitle, Panel, fieldCls, labelCls } from "@/components/admin/ui";
import { assign, saveArticle, transition } from "../actions";

export default async function ArticlePage({ params }: PageProps<"/admin/seo/content/[id]">) {
  const { id } = await params;
  const user = await requirePage("content.edit");
  const role = user.role as Role;
  const a = await db().article.findUnique({ where: { id }, include: { revisions: { orderBy: { version: "desc" }, take: 20 }, assignee: true } });
  if (!a) notFound();
  const staff = await db().user.findMany({ where: { active: true }, select: { id: true, name: true } });
  const q = a.qualityReport as QualityReport | null;
  const sources = (a.sources as { title: string; url: string }[] | null) ?? [];
  const locked = a.status === "PUBLISHED" && role === "EDITOR";
  const T = (action: string, label: string, variant?: "primary" | "secondary" | "danger", extra?: React.ReactNode) => (
    <ActionForm action={transition} className="inline-block"><input type="hidden" name="id" value={a.id} /><input type="hidden" name="action" value={action} />{extra}<Submit variant={variant}>{label}</Submit></ActionForm>
  );
  return (
    <>
      <PageTitle title={a.title} description={`${a.source === "AI" ? "AI draft" : "Manual article"} · /blog/${a.slug}`}>
        <Badge tone={a.status === "PUBLISHED" ? "ok" : a.status === "REJECTED" ? "bad" : a.status === "IN_REVIEW" ? "warn" : "muted"}>{a.status.replace("_", " ").toLowerCase()}</Badge>
      </PageTitle>
      {a.rejectionNote && <p role="note" className="mb-4 rounded-[10px] border border-danger/30 bg-[#fdf3f3] p-3 text-sm"><strong>Sent back:</strong> {a.rejectionNote}</p>}
      <div className="grid gap-4 xl:grid-cols-[1fr_20rem]">
        <Panel title="Edit">
          <ActionForm action={saveArticle} className="space-y-4">
            <input type="hidden" name="id" value={a.id} />
            <div><label className={labelCls} htmlFor="title">Title (H1)</label><input id="title" name="title" defaultValue={a.title} className={fieldCls} readOnly={locked} /></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><label className={labelCls} htmlFor="metaTitle">SEO title (≤ 65, optional)</label><input id="metaTitle" name="metaTitle" defaultValue={a.metaTitle ?? ""} maxLength={65} className={fieldCls} /></div>
              <div><label className={labelCls} htmlFor="targetKeyword">Target keyword</label><input id="targetKeyword" name="targetKeyword" defaultValue={a.targetKeyword ?? ""} className={fieldCls} /></div>
            </div>
            <div><label className={labelCls} htmlFor="description">Meta description</label><textarea id="description" name="description" rows={2} maxLength={200} defaultValue={a.description} className={`${fieldCls} h-auto py-2`} /></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><label className={labelCls} htmlFor="category">Category</label><select id="category" name="category" defaultValue={a.category} className={fieldCls}>{categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select></div>
              <div><label className={labelCls} htmlFor="courseSlug">Promoted course</label><select id="courseSlug" name="courseSlug" defaultValue={a.courseSlug} className={fieldCls}>{courses.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select></div>
            </div>
            <div><label className={labelCls} htmlFor="intro">Introduction</label><textarea id="intro" name="intro" rows={4} defaultValue={a.intro} className={`${fieldCls} h-auto py-2`} /></div>
            <div><label className={labelCls} htmlFor="body">Body — <code>## Heading</code>, blank line between paragraphs, <code>- </code> lists, <code>&gt; </code> notes, <code>```lang</code> code. Internal links: <code>[text](/courses/slug)</code></label><textarea id="body" name="body" rows={22} defaultValue={sectionsToText(a.sections as unknown as Section[])} className={`${fieldCls} h-auto py-2 font-mono text-xs leading-relaxed`} /></div>
            <div><label className={labelCls} htmlFor="faqs">FAQs — <code>Q: …</code> then <code>A: …</code>, blank line between</label><textarea id="faqs" name="faqs" rows={8} defaultValue={faqsToText(a.faqs as { q: string; a: string }[] | null)} className={`${fieldCls} h-auto py-2 font-mono text-xs`} /></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><label className={labelCls} htmlFor="imagePrompt">Image prompt (for designer / image tool)</label><textarea id="imagePrompt" name="imagePrompt" rows={2} defaultValue={a.imagePrompt ?? ""} className={`${fieldCls} h-auto py-2`} /></div>
              <div><label className={labelCls} htmlFor="imageAlt">Image alt text</label><textarea id="imageAlt" name="imageAlt" rows={2} defaultValue={a.imageAlt ?? ""} className={`${fieldCls} h-auto py-2`} /></div>
            </div>
            <div className="flex flex-wrap items-end gap-3"><div className="min-w-48 flex-1"><label className={labelCls} htmlFor="note">Revision note</label><input id="note" name="note" className={fieldCls} placeholder="What changed?" /></div>{!locked && <Submit>Save revision</Submit>}</div>
          </ActionForm>
        </Panel>

        <div className="space-y-4">
          <Panel title="Review">
            <div className="flex flex-wrap gap-2">
              {["DRAFT", "REJECTED"].includes(a.status) && T("submit", "Submit for review")}
              {can(role, "content.publish") && a.status === "IN_REVIEW" && <>{T("approve", "Approve", "secondary")}{T("publish", "Approve & publish", undefined, q && !q.passed ? <label className="mb-2 flex items-center gap-2 text-xs"><input type="checkbox" name="override" value="1" />Publish despite failed checks</label> : null)}</>}
              {can(role, "content.publish") && a.status === "APPROVED" && T("publish", "Publish", undefined, q && !q.passed ? <label className="mb-2 flex items-center gap-2 text-xs"><input type="checkbox" name="override" value="1" />Publish despite failed checks</label> : null)}
              {can(role, "content.publish") && a.status === "PUBLISHED" && T("unpublish", "Unpublish", "danger")}
            </div>
            {can(role, "content.publish") && ["IN_REVIEW", "APPROVED"].includes(a.status) && (
              <ActionForm action={transition} className="mt-4"><input type="hidden" name="id" value={a.id} /><input type="hidden" name="action" value="reject" />
                <label className={labelCls} htmlFor="rn">Send back with a note</label><input id="rn" name="note" className={fieldCls} /><div className="mt-2"><Submit variant="danger">Reject</Submit></div></ActionForm>
            )}
            {a.status === "PUBLISHED" && <p className="mt-3 text-sm"><a className="text-royal hover:underline" href={absoluteUrl(`/blog/${a.slug}`)} target="_blank" rel="noreferrer">View live page ↗</a></p>}
            {can(role, "content.generate") && (
              <ActionForm action={assign} className="mt-4 flex items-end gap-2"><input type="hidden" name="id" value={a.id} />
                <div className="flex-1"><label className={labelCls} htmlFor="as">Assigned editor</label><select id="as" name="assigneeId" defaultValue={a.assigneeId ?? ""} className={fieldCls}><option value="">Unassigned</option>{staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div><Submit variant="secondary">Assign</Submit></ActionForm>
            )}
          </Panel>
          <Panel title="Quality checks">
            {q ? (<><p className="mb-2 text-sm"><Badge tone={q.passed ? "ok" : "warn"}>{q.score}/100 {q.passed ? "passed" : "needs work"}</Badge>{!q.sourced && <span className="ml-2"><Badge tone="warn">unsourced</Badge></span>}</p>
              <ul className="space-y-1 text-xs">{q.checks.map((c) => <li key={c.name} className={c.ok ? "text-muted" : "text-danger"}>{c.ok ? "✓" : "✗"} {c.name}{c.note ? ` — ${c.note}` : ""}</li>)}</ul>
              {q.llm?.issues?.length ? <><p className="mt-3 text-xs font-semibold">AI review ({q.llm.score}/100)</p><ul className="list-disc pl-4 text-xs text-muted">{q.llm.issues.map((i, n) => <li key={n}>{i}</li>)}</ul></> : null}</>) : <p className="text-sm text-muted">No automated report (manual article).</p>}
          </Panel>
          {sources.length > 0 && <Panel title="Sources"><ul className="space-y-1 text-xs">{sources.map((s) => <li key={s.url}><a className="break-all text-royal hover:underline" href={s.url} target="_blank" rel="noreferrer">{s.title || s.url}</a></li>)}</ul></Panel>}
          <Panel title="Revisions"><ul className="space-y-1 text-xs text-muted">{a.revisions.map((r) => <li key={r.id}>v{r.version} · {r.createdAt.toISOString().slice(0, 16).replace("T", " ")} · {r.authorEmail ?? "system"} · {r.note}</li>)}</ul></Panel>
        </div>
      </div>
    </>
  );
}
