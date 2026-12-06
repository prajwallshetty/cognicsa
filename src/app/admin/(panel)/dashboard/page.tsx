import Link from "next/link";
import { requireUser } from "@/lib/auth/session";
import { can, roleLabels, type Role } from "@/lib/auth/permissions";
import { db } from "@/lib/prisma";
import { integrationCards } from "@/lib/services/system/status";
import { DbCard, StatusGrid } from "@/components/admin/health";
import { PageTitle, Panel, Stat, Table, td, th } from "@/components/admin/ui";
import { ActionForm, Submit } from "@/components/admin/forms";
import { retestAll } from "../settings/actions";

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
  const links = ([["/admin/seo", "SEO Engine", "seo.view"], ["/admin/analytics", "Analytics", "analytics.view"], ["/admin/seo/growth", "Growth engine", "growth.view"], ["/admin/settings/integrations", "Integrations", "seo.view"], ["/admin/settings/environment", "Environment", "settings.credentials"], ["/admin/users", "Admin users", "settings.users"]] as const).filter(([, , c]) => can(role, c));
  return (
    <>
      <PageTitle title="Dashboard" description={`Signed in as ${user.name} (${roleLabels[role]}). Everything on this page is read live from the database and your connected services.`} />
      {sp.denied && <p role="alert" className="mb-4 rounded-[10px] border border-line-strong bg-[#fff4de] p-3 text-sm">Your role does not have access to that section.</p>}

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

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Panel title="Go to" className="lg:col-span-1"><ul className="space-y-2 text-sm">{links.map(([h, l]) => <li key={h}><Link className="text-royal hover:underline" href={h}>{l}</Link></li>)}</ul></Panel>
        <Panel title="Recent activity" className="lg:col-span-2">
          {logs.length ? <Table><thead className="bg-mist"><tr><th className={th}>Time (UTC)</th><th className={th}>User</th><th className={th}>Action</th></tr></thead><tbody className="divide-y divide-line">{logs.map((l) => <tr key={l.id}><td className={td}>{l.createdAt.toISOString().slice(0, 16).replace("T", " ")}</td><td className={td}>{l.userEmail ?? "system"}</td><td className={`${td} font-mono text-xs`}>{l.action}</td></tr>)}</tbody></Table> : <p className="text-sm text-muted">No activity yet.</p>}
        </Panel>
      </div>
    </>
  );
}
