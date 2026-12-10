import Link from "next/link";
import { cmsDashboard } from "@/lib/cms/dashboard";
import { requirePage } from "@/lib/auth/session";
import { can, type Role } from "@/lib/auth/permissions";
import { PageTitle, Panel, Stat, Badge, Table, th, td } from "@/components/admin/ui";
import { routes } from "@/lib/routes";
import { capabilities } from "@/lib/content/technologies";
import { programmes } from "@/lib/content/programmes";

/** Where each public page's content comes from, so editors know what the CMS controls today. */
function sourceOf(path: string): [string, string | null] {
  if (capabilities.some((c) => c.href === path)) return ["Built-in template. A published CMS service with this slug replaces its text field by field.", "/admin/cms/service"];
  if (programmes.some((p) => p.path === path)) return ["Built-in template. A published CMS course with this slug replaces its text field by field.", "/admin/cms/course"];
  return ["Built-in (code). SEO title and description can be overridden in the SEO Engine.", null];
}

const mb = (n: number) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`);
const when = (d: Date | string) => new Date(d).toISOString().slice(0, 16).replace("T", " ");

export default async function CmsHome() {
  const u = await requirePage("cms.view");
  const d = await cmsDashboard();
  const edit = can(u.role as Role, "cms.edit");
  const health = [
    ["Media storage", d.storage.files ? `${d.storage.files} files, ${mb(d.storage.bytes)}` : "Empty"],
    ["Activity outbox (SEO notifications)", `${d.pendingEvents} pending`],
    ["Active menus", d.menusActive ? `${d.menusActive} live` : "None — built-in navigation in use"],
  ];
  return (
    <>
      <PageTitle title="Website CMS" description="Manage pages, blog, media, navigation, forms and company content. The SEO Engine is a separate module and is not changed from here." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        <Stat label="Published pages" value={d.pages.published} /><Stat label="Drafts" value={d.pages.draft} /><Stat label="In review" value={d.pages.review} />
        <Stat label="Scheduled" value={d.pages.scheduled} /><Stat label="Blog articles" value={d.articles} sub={`${d.articleReview} in review`} /><Stat label="Media files" value={d.media} sub={mb(d.storage.bytes)} />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="New submissions" value={d.submissions.new} sub={`${d.submissions.total} total`} /><Stat label="Pending approvals" value={d.pages.review + d.pendingEntries} sub="pages + drafts of structured content" />
        <Stat label="Archived pages" value={d.pages.archived} /><Stat label="Content modules" value={Object.values(d.entries).reduce((a, b) => a + b, 0)} sub="services, courses, team, FAQs…" />
      </div>
      {edit && <Panel title="Quick actions" className="mt-4"><div className="flex flex-wrap gap-2 text-sm">
        {[["/admin/cms/pages/new", "New page"], ["/admin/cms/media", "Upload media"], ["/admin/cms/navigation", "Edit menus"], ["/admin/cms/submissions", "Review submissions"], ["/admin/cms/blog", "Blog articles"], ["/admin/cms/settings", "Site settings"]].map(([h, l]) => <Link key={h} href={h} className="rounded-full border border-line-strong px-4 py-1.5 hover:border-royal hover:text-royal">{l}</Link>)}
      </div></Panel>}
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel title="Recently updated pages">
          {d.recent.length ? <Table><thead><tr><th className={th}>Page</th><th className={th}>Status</th><th className={th}>Updated</th></tr></thead><tbody>{d.recent.map((p) => <tr key={p.id} className="border-t border-line"><td className={td}><Link className="text-royal hover:underline" href={`/admin/cms/pages/${p.id}`}>{p.title}</Link><div className="text-xs text-muted">/{p.slug}</div></td><td className={td}><Badge tone={p.status === "PUBLISHED" ? "ok" : p.status === "ARCHIVED" ? "muted" : "info"}>{p.status}</Badge></td><td className={td}>{when(p.updatedAt)}<div className="text-xs text-muted">{p.updatedBy}</div></td></tr>)}</tbody></Table> : <p className="text-sm text-muted">No CMS pages yet. Existing site pages are unchanged; create a page to publish new content.</p>}
        </Panel>
        <Panel title="Publishing activity">
          {d.activity.length ? <ul className="divide-y divide-line text-sm">{d.activity.map((a) => <li key={a.id} className="py-2"><span className="font-medium">{a.kind} v{a.version}</span> <Badge>{a.status}</Badge> <span className="text-muted">{a.note ?? ""} · {a.authorEmail} · {when(a.createdAt)}</span></li>)}</ul> : <p className="text-sm text-muted">Nothing yet.</p>}
        </Panel>
      </div>
      <Panel title="System health" className="mt-4"><dl className="grid gap-3 text-sm sm:grid-cols-3">{health.map(([k, v]) => <div key={k}><dt className="text-muted">{k}</dt><dd className="font-medium">{v}</dd></div>)}</dl><p className="mt-3 text-xs text-muted">Summary refreshed {when(d.generatedAt)} UTC (cached for a minute; it refreshes immediately after any CMS change).</p></Panel>
      <Panel title="Where each page's content comes from" className="mt-4" description={`${routes.length} built-in routes, plus ${d.pages.published} published CMS page${d.pages.published === 1 ? "" : "s"} at their own URLs and every published blog post at /blog/…. Header and footer links come from an active CMS menu when there is one, otherwise from the built-in navigation.`}>
        <Table><thead><tr><th className={th}>Page</th><th className={th}>Content source</th></tr></thead><tbody>{routes.map((r) => { const [src, href] = sourceOf(r.path); return <tr key={r.path} className="border-t border-line"><td className={`${td} font-mono text-xs`}><a className="text-royal hover:underline" href={r.path} target="_blank" rel="noreferrer">{r.path}</a></td><td className={`${td} text-sm`}>{src}{href && <> <Link className="text-royal hover:underline" href={href}>Manage</Link></>}</td></tr>; })}</tbody></Table>
      </Panel>
    </>
  );
}
