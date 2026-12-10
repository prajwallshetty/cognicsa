import Link from "next/link";
import { requireUser } from "@/lib/auth/session";
import { can, roleLabels, type Role } from "@/lib/auth/permissions";
import { db } from "@/lib/prisma";
import { integrationCards } from "@/lib/services/system/status";
import { DbCard, StatusGrid } from "@/components/admin/health";
import { PageTitle, Panel, Stat, Table, td, th } from "@/components/admin/ui";
import { ActionForm, Submit } from "@/components/admin/forms";
import { retestAll } from "../settings/actions";
import { cmsDashboard } from "@/lib/cms/dashboard";
import { capabilities } from "@/lib/content/technologies";
import { programmes } from "@/lib/content/programmes";

export const metadata = { title: "Dashboard" };
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000);

export default async function Dashboard({ searchParams }: PageProps<"/admin/dashboard">) {
  const user = await requireUser();
  const role = user.role as Role;
  const sp = await searchParams;
  const { cards, health } = await integrationCards();
  const since = daysAgo(30);
  const [open, review, leads, gsc, logs] = await Promise.all([
    db().seoAction.count({ where: { status: { in: ["PROPOSED", "PREPARED", "APPROVED"] } } }),
    db().article.count({ where: { status: "IN_REVIEW" } }),
    db().lead.count({ where: { createdAt: { gte: since } } }),
    db().gscDaily.aggregate({ where: { date: { gte: since } }, _sum: { clicks: true, impressions: true }, _count: true }),
    db().auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 8 }),
  ]);
  const cms = can(role, "cms.view") ? await cmsDashboard() : null;
  const actions = ([["/admin/cms/pages/new", "New page", "cms.edit"], ["/admin/seo/content", "New article", "content.edit"], ["/admin/cms/media", "Upload media", "cms.media"], ["/admin/cms/service/new", "Add service", "cms.edit"], ["/admin/cms/course/new", "Add course", "cms.edit"], ["/admin/cms/submissions?status=NEW", "Review new submissions", "cms.submissions"], ["/admin/seo/trending", "AI blog topics", "content.edit"], ["/admin/seo/tracking", "Check tracking", "seo.audit"]] as const).filter(([, , c]) => can(role, c));
  return (
    <>
      <PageTitle title="Dashboard" description={`Signed in as ${user.name} (${roleLabels[role]}). Everything on this page is read live from the database and your connected services.`} />
      {sp.denied && <p role="alert" className="mb-4 rounded-[10px] border border-line-strong bg-[#fff4de] p-3 text-sm">Your role does not have access to that section.</p>}

      {actions.length > 0 && (
        <nav aria-label="Quick actions" className="mb-4 flex flex-wrap gap-2">
          {actions.map(([h, l]) => <Link key={h} href={h} className="rounded-full border border-line-strong bg-white px-3.5 py-1.5 text-sm text-navy-900 hover:border-royal hover:text-royal">{l}</Link>)}
        </nav>
      )}

      {cms && (
        <>
          <h2 className="mb-3 font-display text-lg font-semibold">Website content</h2>
          <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="CMS pages published" value={cms.pages.published} sub={`${cms.pages.draft} draft · ${cms.pages.review} in review · ${cms.pages.scheduled} scheduled · ${cms.pages.archived} archived`} />
            <Stat label="Blog posts published" value={cms.articles} sub={`${cms.articleReview} in review`} />
            <Stat label="Services" value={capabilities.length} sub={`built-in pages · ${cms.entries.service ?? 0} CMS entr${(cms.entries.service ?? 0) === 1 ? "y" : "ies"}`} />
            <Stat label="Courses" value={programmes.length + 1} sub={`built-in pages · ${cms.entries.course ?? 0} CMS entr${(cms.entries.course ?? 0) === 1 ? "y" : "ies"}`} />
            <Stat label="Media files" value={cms.media} />
            <Stat label="New form submissions" value={cms.submissions.new} sub={`${cms.submissions.total} in total`} />
            <Stat label="Active CMS menus" value={cms.menusActive} sub={cms.menusActive ? undefined : "built-in navigation shown"} />
            <Stat label="Unpublished CMS entries" value={cms.pendingEntries} />
          </div>
        </>
      )}

      <Panel title="Database health" action={can(role, "settings.credentials") ? <Link href="/admin/settings/integrations#database" className="text-sm text-royal hover:underline">Manage</Link> : undefined}><DbCard h={health} detailed={can(role, "settings.credentials")} /></Panel>

      <h2 className="mt-6 mb-3 flex flex-wrap items-center justify-between gap-3 font-display text-lg font-semibold">Integrations
        {can(role, "settings.credentials") && <ActionForm action={retestAll}><Submit variant="secondary" pendingText="Testing…">Re-test all connections</Submit></ActionForm>}
      </h2>
      <StatusGrid cards={cards} />

      <h2 className="mt-6 mb-3 font-display text-lg font-semibold">At a glance</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Organic clicks (30d)" value={gsc._count ? (gsc._sum.clicks ?? 0).toLocaleString("en-IN") : undefined} unavailable={gsc._count ? undefined : "Search Console not synced"} sub={gsc._count ? `${(gsc._sum.impressions ?? 0).toLocaleString("en-IN")} impressions` : undefined} />
        <Stat label="Enquiries (30d)" value={leads} />
        <Stat label="Open SEO actions" value={open} />
        <Stat label="Articles in review" value={review} />
      </div>

      <div className="mt-6 min-w-0">
        <Panel title="Recent activity">
          {logs.length ? <Table><thead className="bg-mist"><tr><th className={th}>Time (UTC)</th><th className={th}>User</th><th className={th}>Action</th></tr></thead><tbody className="divide-y divide-line">{logs.map((l) => <tr key={l.id}><td className={td}>{l.createdAt.toISOString().slice(0, 16).replace("T", " ")}</td><td className={td}>{l.userEmail ?? "system"}</td><td className={`${td} font-mono text-xs`}>{l.action}</td></tr>)}</tbody></Table> : <p className="text-sm text-muted">No activity yet.</p>}
        </Panel>
      </div>
    </>
  );
}
