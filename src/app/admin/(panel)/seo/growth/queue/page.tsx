import { requirePage } from "@/lib/auth/session";
import { can, type Role } from "@/lib/auth/permissions";
import { db } from "@/lib/prisma";
import { PageTitle, Panel } from "@/components/admin/ui";
import { ActionCard, GrowthTabs } from "../parts";

const FILTERS = [["open", "Needs attention (incl. approved, awaiting execution)"], ["EXECUTED", "Executed"], ["MEASURED", "Measured"], ["POSTPONED", "Postponed"], ["REJECTED", "Rejected"], ["FAILED", "Failed"]] as const;

export default async function Queue({ searchParams }: PageProps<"/admin/seo/growth/queue">) {
  const user = await requirePage("growth.view");
  const sp = await searchParams;
  const f = typeof sp.f === "string" ? sp.f : "open";
  const kind = typeof sp.kind === "string" ? sp.kind : "";
  const where = { ...(f === "open" ? { status: { in: ["PROPOSED", "PREPARED", "APPROVED"] as ("PROPOSED" | "PREPARED" | "APPROVED")[] } } : { status: f as never }), ...(kind ? { kind } : {}) };
  const [rows, kinds] = await Promise.all([db().seoAction.findMany({ where, orderBy: [{ priority: "desc" }, { createdAt: "desc" }], take: 60 }), db().seoAction.groupBy({ by: ["kind"], _count: true })]);
  const canManage = can(user.role as Role, "growth.manage");
  return (
    <>
      <PageTitle title="Action queue" description="Every recommendation with the data behind it. Nothing changes on the live site until a person approves it and presses Execute (unless an administrator enabled restricted automatic execution for a low-risk kind)." />
      <GrowthTabs current="/admin/seo/growth/queue" />
      <Panel>
        <form className="flex flex-wrap items-end gap-3" method="get" aria-label="Filter actions">
          <div><label className="mb-1 block text-xs font-medium text-muted" htmlFor="f">Status</label><select id="f" name="f" defaultValue={f} className="h-9 rounded-[10px] border border-line-strong bg-white px-3 text-sm">{FILTERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
          <div><label className="mb-1 block text-xs font-medium text-muted" htmlFor="kind">Type</label><select id="kind" name="kind" defaultValue={kind} className="h-9 rounded-[10px] border border-line-strong bg-white px-3 text-sm"><option value="">All types</option>{kinds.map((k) => <option key={k.kind} value={k.kind}>{k.kind.replaceAll("_", " ")} ({k._count})</option>)}</select></div>
          <button className="inline-flex h-9 items-center rounded-full bg-navy-900 px-4 text-sm font-medium text-white hover:bg-cobalt">Filter</button>
        </form>
      </Panel>
      <div className="mt-4 space-y-4">
        {rows.length ? await Promise.all(rows.map((a) => <ActionCard key={a.id} a={a} canManage={canManage} canPublish={can(user.role as Role, "content.publish")} />)) : <Panel><p className="text-sm text-muted">Nothing here. Run the SEO Brain from the dashboard to analyse your latest data.</p></Panel>}
      </div>
    </>
  );
}
