import { requirePage } from "@/lib/auth/session";
import { can, type Role } from "@/lib/auth/permissions";
import { db } from "@/lib/prisma";
import { competitorChanges } from "@/lib/services/growth/competitors";
import { ActionForm, Submit } from "@/components/admin/forms";
import { Badge, PageTitle, Panel, fieldCls, labelCls } from "@/components/admin/ui";
import { GrowthTabs } from "../parts";
import { addCompetitorAction, crawlCompetitorAction, removeCompetitor, runWorkflow } from "../actions";

export default async function Competitors() {
  const user = await requirePage("growth.view");
  const canManage = can(user.role as Role, "growth.manage");
  const comps = await db().competitor.findMany({ where: { active: true }, orderBy: { createdAt: "asc" } });
  const details = await Promise.all(comps.map(async (c) => ({ c, ch: await competitorChanges(c.id) })));
  const ideas = await db().seoAction.findMany({ where: { origin: "competitor" }, orderBy: { createdAt: "desc" }, take: 10 });
  return (
    <>
      <PageTitle title="Competitor intelligence" description="Only public information is read: robots.txt is respected, the public sitemap is used, and only the URL, title, description and headings of pages are stored — never their content. Topic ideas are written in your own words; competitor content is never copied. Competitor demand is not measured, so these ideas are low-confidence AI suggestions.">
        {canManage && comps.length > 0 && <ActionForm action={runWorkflow}><input type="hidden" name="type" value="competitor_scan" /><Submit pendingText="Scanning…">Scan all now</Submit></ActionForm>}
      </PageTitle>
      <GrowthTabs current="/admin/seo/growth/competitors" />
      {canManage && (
        <Panel title="Add a competitor domain">
          <ActionForm action={addCompetitorAction} className="flex flex-wrap items-end gap-3" resetOnSuccess>
            <div className="min-w-60"><label className={labelCls} htmlFor="domain">Domain</label><input id="domain" name="domain" placeholder="example-academy.com" className={fieldCls} required /></div>
            <div><label className={labelCls} htmlFor="label">Label (optional)</label><input id="label" name="label" className={fieldCls} /></div>
            <Submit>Add</Submit>
          </ActionForm>
        </Panel>
      )}
      <div className="mt-4 space-y-4">
        {details.map(({ c, ch }) => (
          <Panel key={c.id} title={c.label || c.domain} description={`${c.domain} · ${ch.total} public URLs known · ${c.lastCrawlAt ? `last crawl ${c.lastCrawlAt.toISOString().slice(0, 10)}` : "not crawled yet"}`} action={canManage && <div className="flex gap-2"><ActionForm action={crawlCompetitorAction}><input type="hidden" name="id" value={c.id} /><Submit variant="secondary" pendingText="Crawling…">Crawl now</Submit></ActionForm><ActionForm action={removeCompetitor}><input type="hidden" name="id" value={c.id} /><Submit variant="danger">Stop</Submit></ActionForm></div>}>
            {c.lastError && <p role="alert" className="mb-3 text-sm text-danger">Last crawl problem: {c.lastError}</p>}
            {ch.baselineOnly && ch.total > 0 && <p className="mb-3 text-xs text-muted">First crawl — recorded as a baseline. New and removed pages are reported from the next crawl on.</p>}
            <div className="grid gap-4 text-sm md:grid-cols-3">
              <div><h3 className="font-semibold">New pages</h3>{ch.newPages.length ? <ul className="mt-1 space-y-1">{ch.newPages.slice(0, 8).map((p) => <li key={p.id} className="break-words">{p.title || p.url}</li>)}</ul> : <p className="mt-1 text-muted">None detected.</p>}</div>
              <div><h3 className="font-semibold">Site structure</h3><ul className="mt-1 space-y-1">{ch.sections.map(([s, n]) => <li key={s}>/{s} <span className="text-muted">· {n}</span></li>)}</ul></div>
              <div><h3 className="font-semibold">Course / programme pages</h3>{ch.courses.length ? <ul className="mt-1 space-y-1">{ch.courses.slice(0, 8).map((p) => <li key={p.id} className="break-words">{p.title}</li>)}</ul> : <p className="mt-1 text-muted">None identified.</p>}</div>
            </div>
          </Panel>
        ))}
        {!comps.length && <Panel><p className="text-sm text-muted">No competitors configured.</p></Panel>}
      </div>
      <Panel title="Topic ideas from competitor coverage" className="mt-4" description="These appear in the action queue for your decision.">
        {ideas.length ? <ul className="space-y-2 text-sm">{ideas.map((a) => <li key={a.id}><Badge tone="warn">AI recommendation</Badge> {a.title} <span className="text-muted">— {a.status.toLowerCase()}</span></li>)}</ul> : <p className="text-sm text-muted">None yet.</p>}
      </Panel>
    </>
  );
}
