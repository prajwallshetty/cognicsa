import { notFound } from "next/navigation";
import { requirePage } from "@/lib/auth/session";
import { db } from "@/lib/prisma";
import { can, type Role } from "@/lib/auth/permissions";
import { categories } from "@/lib/blog/types";
import { offerings } from "@/lib/seo/catalogue";
import { faqsToText, sectionsToText } from "@/lib/seo/article-text";
import type { Section } from "@/lib/blog/types";
import type { QualityReport } from "@/lib/seo/quality";
import { absoluteUrl } from "@/lib/seo";
import { ActionForm, Submit } from "@/components/admin/forms";
import { Blocks } from "@/components/blog/rich-text";
import { Badge, PageTitle, Panel, fieldCls, labelCls } from "@/components/admin/ui";
import { assign, deleteArticle, regenerate, saveArticle, transition } from "../actions";
import type { Research } from "@/lib/blog-engine/engine";

export const maxDuration = 300;

export default async function ArticlePage({ params }: PageProps<"/admin/seo/content/[id]">) {
  const { id } = await params;
  const user = await requirePage("content.edit");
  const role = user.role as Role;
  const a = await db().article.findUnique({ where: { id }, include: { revisions: { orderBy: { version: "desc" }, take: 20 }, assignee: true } });
  if (!a) notFound();
  const staff = await db().user.findMany({ where: { active: true }, select: { id: true, name: true } });
  const topic = await db().blogTopic.findUnique({ where: { articleId: id } });
  const research = topic?.research as unknown as Research | null | undefined;
  const headings = (a.sections as unknown as Section[]).map((s) => s.h);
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
              <div><label className={labelCls} htmlFor="courseSlug">Related Cognicsa page</label><select id="courseSlug" name="courseSlug" defaultValue={a.courseSlug} className={fieldCls}>{offerings.map((o) => <option key={o.slug} value={o.slug}>{o.name}</option>)}</select></div>
            </div>
            <div><label className={labelCls} htmlFor="intro">Introduction</label><textarea id="intro" name="intro" rows={4} defaultValue={a.intro} className={`${fieldCls} h-auto py-2`} /></div>
            <div><label className={labelCls} htmlFor="body">Body — <code>## Heading</code>, blank line between paragraphs, <code>- </code> lists, <code>&gt; </code> notes, <code>```lang</code> code. Internal links: <code>[text](/academy/programmes/ai-finishing-school)</code></label><textarea id="body" name="body" rows={22} defaultValue={sectionsToText(a.sections as unknown as Section[])} className={`${fieldCls} h-auto py-2 font-mono text-xs leading-relaxed`} /></div>
            <div><label className={labelCls} htmlFor="faqs">FAQs — <code>Q: …</code> then <code>A: …</code>, blank line between</label><textarea id="faqs" name="faqs" rows={8} defaultValue={faqsToText(a.faqs as { q: string; a: string }[] | null)} className={`${fieldCls} h-auto py-2 font-mono text-xs`} /></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><label className={labelCls} htmlFor="imagePrompt">Image prompt (for designer / image tool)</label><textarea id="imagePrompt" name="imagePrompt" rows={2} defaultValue={a.imagePrompt ?? ""} className={`${fieldCls} h-auto py-2`} /></div>
              <div><label className={labelCls} htmlFor="imageAlt">Image alt text</label><textarea id="imageAlt" name="imageAlt" rows={2} defaultValue={a.imageAlt ?? ""} className={`${fieldCls} h-auto py-2`} /></div>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div><label className={labelCls} htmlFor="tags">Tags (comma separated)</label><input id="tags" name="tags" defaultValue={a.tags.join(", ")} className={fieldCls} /></div>
              <div><label className={labelCls} htmlFor="imageUrl">Featured image (path on this site)</label><input id="imageUrl" name="imageUrl" defaultValue={a.imageUrl ?? ""} className={fieldCls} placeholder="/blog/example.webp" /></div>
              <div><label className={labelCls} htmlFor="imageCredit">Image credit and licence</label><input id="imageCredit" name="imageCredit" defaultValue={a.imageCredit ?? ""} className={fieldCls} /></div>
            </div>
            <div className="flex flex-wrap items-end gap-3"><div className="min-w-48 flex-1"><label className={labelCls} htmlFor="note">Revision note</label><input id="note" name="note" className={fieldCls} placeholder="What changed?" /></div>{!locked && <Submit>Save revision</Submit>}</div>
          </ActionForm>
          <details className="mt-6 border-t border-line pt-4">
            <summary className="cursor-pointer text-sm font-medium text-royal">Preview the saved version</summary>
            <article className="mt-4 max-w-3xl space-y-4">
              <h1 className="font-display text-2xl font-semibold text-navy-900">{a.title}</h1>
              <p className="text-ink/80">{a.intro}</p>
              {(a.sections as unknown as Section[]).map((s, i) => <section key={i} className="space-y-3"><h2 className="font-display text-xl font-semibold text-navy-900">{s.h}</h2><Blocks blocks={s.body} /></section>)}
              {(a.faqs as { q: string; a: string }[] | null)?.map((f) => <div key={f.q}><h3 className="font-semibold">{f.q}</h3><p className="text-ink/80">{f.a}</p></div>)}
            </article>
          </details>
        </Panel>

        <div className="space-y-4">
          <Panel title="Review">
            <div className="flex flex-wrap gap-2">
              {["DRAFT", "REJECTED"].includes(a.status) && T("submit", "Submit for review")}
              {can(role, "content.publish") && a.status === "IN_REVIEW" && <>{T("approve", "Approve", "secondary")}{T("publish", "Approve & publish", undefined, q && !q.passed ? <label className="mb-2 flex items-center gap-2 text-xs"><input type="checkbox" name="override" value="1" />Publish despite failed checks</label> : null)}</>}
              {can(role, "content.publish") && a.status === "APPROVED" && T("publish", "Publish", undefined, q && !q.passed ? <label className="mb-2 flex items-center gap-2 text-xs"><input type="checkbox" name="override" value="1" />Publish despite failed checks</label> : null)}
              {can(role, "content.publish") && a.status === "PUBLISHED" && T("unpublish", "Unpublish", "danger")}
              {can(role, "content.publish") && a.status === "ARCHIVED" && T("restore", "Restore as draft", "secondary")}
            </div>
            {can(role, "content.publish") && a.status !== "ARCHIVED" && (
              <ActionForm action={transition} className="mt-3" confirm={a.status === "PUBLISHED" ? "Archive this article? It will be removed from the website (kept here with its history)." : "Archive this article?"}><input type="hidden" name="id" value={a.id} /><input type="hidden" name="action" value="archive" /><Submit variant="secondary">Archive</Submit></ActionForm>
            )}
            {can(role, "content.publish") && ["DRAFT", "REJECTED", "ARCHIVED"].includes(a.status) && (
              <ActionForm action={deleteArticle} className="mt-3" confirm="Delete this article permanently, with all its versions? This cannot be undone."><input type="hidden" name="id" value={a.id} /><Submit variant="danger">Delete permanently</Submit></ActionForm>
            )}
            {can(role, "content.publish") && ["IN_REVIEW", "APPROVED"].includes(a.status) && (
              <ActionForm action={transition} className="mt-4"><input type="hidden" name="id" value={a.id} /><input type="hidden" name="action" value="schedule" />
                <label className={labelCls} htmlFor="when">Approve and schedule (India time)</label><input id="when" name="when" type="datetime-local" required className={fieldCls} />
                {a.scheduledFor && <p className="mt-1 text-xs text-muted">Scheduled for {a.scheduledFor.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })}</p>}
                <div className="mt-2"><Submit variant="secondary">Schedule</Submit></div></ActionForm>
            )}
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
          {can(role, "content.generate") && a.status !== "PUBLISHED" && headings.length > 0 && (
            <Panel title="Regenerate one section" description="Rewrites that section only, saves a revision and clears the approval.">
              <ActionForm action={regenerate} className="space-y-2"><input type="hidden" name="id" value={a.id} />
                <select name="section" aria-label="Section" className={fieldCls}>{headings.map((h, i) => <option key={i} value={i}>{h}</option>)}</select>
                <input name="instruction" aria-label="Instruction" placeholder="What should change? (optional)" className={fieldCls} />
                <Submit variant="secondary" pendingText="Rewriting…">Regenerate</Submit>
              </ActionForm>
            </Panel>
          )}
          {research && (
            <Panel title="Research notes" description={`Collected ${research.at.slice(0, 10)} · summarised by ${research.provider}. This is not an independent fact check.`}>
              {topic?.sensitiveReason && <p className="mb-2 text-xs text-danger">Sensitive subject: {topic.sensitiveReason}. Never published automatically.</p>}
              {[["Needs your review", research.needsReview], ["Sources disagree", research.conflicts]].map(([label, list]) => (list as string[]).length > 0 && (
                <div key={label as string} className="mb-3"><p className="text-xs font-semibold">{label as string}</p><ul className="list-disc pl-4 text-xs text-muted">{(list as string[]).map((x, i) => <li key={i}>{x}</li>)}</ul></div>
              ))}
              <details className="text-xs"><summary className="cursor-pointer font-medium">{research.facts.length} cited facts</summary><ul className="mt-2 list-disc pl-4 text-muted">{research.facts.map((x, i) => <li key={i}>{x.claim} [{x.sources.join(", ")}]</li>)}</ul></details>
            </Panel>
          )}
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
