import { Suspense } from "react";
import Link from "next/link";
import { requirePage } from "@/lib/auth/session";
import { can, type Role } from "@/lib/auth/permissions";
import { resolveRange, presets, type Range } from "@/lib/analytics/range";
import { connectionStatus } from "@/lib/analytics/data";
import { PageTitle, fieldCls, labelCls } from "@/components/admin/ui";
import { DashboardSkeleton } from "@/components/analytics/viz";
import { syncNow } from "./actions";
import { Activity, ConnectionBar, Courses, Enquiries, Live, Overview, Pages, Reports, Seo, Sources, Traffic } from "./sections";

export const metadata = { title: "Analytics" };

const tabs = [["overview", "Overview"], ["live", "Live"], ["traffic", "Traffic"], ["pages", "Pages"], ["seo", "SEO"], ["enquiries", "Enquiries & admissions"], ["courses", "Courses"], ["sources", "Sources & campaigns"], ["activity", "Admin activity"], ["reports", "Reports"]] as const;
type Tab = (typeof tabs)[number][0];
const qs = (r: Range) => `range=${r.preset}${r.preset === "custom" ? `&from=${r.from}&to=${r.to}` : ""}`;

export default async function AnalyticsPage({ searchParams }: PageProps<"/admin/analytics">) {
  const user = await requirePage("analytics.view");
  const sp = await searchParams;
  const one = (k: string) => { const v = sp[k]; return Array.isArray(v) ? v[0] : v; };
  const manage = can(user.role as Role, "analytics.manage");
  const wanted = tabs.find(([t]) => t === one("tab"))?.[0] ?? "overview";
  const tab: Tab = (wanted === "activity" || wanted === "reports") && !manage ? "overview" : wanted;
  const r = resolveRange({ range: one("range"), from: one("from"), to: one("to") });
  const conn = await connectionStatus();
  const visibleTabs = tabs.filter(([t]) => manage || (t !== "activity" && t !== "reports"));
  return (
    <>
      <PageTitle title="Analytics" description="How the website is performing: visitors, sources, pages, search, enquiries and admissions — from GA4, Search Console and the Academy's own enquiry records." />
      <ConnectionBar c={conn} canSync={manage} syncAction={syncNow} />

      <nav aria-label="Analytics sections" className="mb-4 flex flex-wrap gap-1.5">
        {visibleTabs.map(([t, l]) => <Link key={t} href={`/admin/analytics?tab=${t}&${qs(r)}`} aria-current={t === tab ? "page" : undefined} className={`rounded-full px-3.5 py-1.5 text-sm transition-colors ${t === tab ? "bg-navy-900 text-white" : "border border-line bg-white text-muted hover:text-navy-900"}`}>{l}</Link>)}
      </nav>

      {tab !== "live" && (
        <div className="mb-5 flex flex-wrap items-end gap-3 rounded-[var(--radius-md)] border border-line bg-white p-3" data-range-bar>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Date range">
            {presets.map(([k, l]) => <Link key={k} href={`/admin/analytics?tab=${tab}&range=${k}`} aria-current={r.preset === k ? "true" : undefined} className={`rounded-full px-3 py-1 text-xs font-medium ${r.preset === k ? "bg-royal text-white" : "bg-cloud text-muted hover:text-navy-900"}`}>{l}</Link>)}
          </div>
          <form action="/admin/analytics" className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="tab" value={tab} /><input type="hidden" name="range" value="custom" />
            <label><span className={labelCls}>From</span><input type="date" name="from" defaultValue={r.from} max={new Date().toISOString().slice(0, 10)} className={`${fieldCls} w-auto`} required /></label>
            <label><span className={labelCls}>To</span><input type="date" name="to" defaultValue={r.to} max={new Date().toISOString().slice(0, 10)} className={`${fieldCls} w-auto`} required /></label>
            <button className="h-9 rounded-full border border-line-strong px-4 text-sm font-medium hover:border-navy-900">Apply</button>
          </form>
          <p className="ml-auto text-xs text-muted" data-range-label>Showing <strong>{r.label}</strong> · {r.from} → {r.to} · compared with {r.prevFrom} → {r.prevTo} · UTC days</p>
        </div>
      )}

      {tab === "live" ? <Live /> : (
        <Suspense key={`${tab}|${r.from}|${r.to}`} fallback={<DashboardSkeleton />}>
          <Tab tab={tab} r={r} canManage={manage} isOwner={can(user.role as Role, "settings.users")} />
        </Suspense>
      )}
    </>
  );
}

async function Tab({ tab, r, canManage, isOwner }: { tab: Tab; r: Range; canManage: boolean; isOwner: boolean }) {
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? "https://cognicsa.com";
  switch (tab) {
    case "traffic": return <Traffic r={r} />;
    case "pages": return <Pages r={r} />;
    case "seo": return <Seo r={r} />;
    case "enquiries": return <Enquiries r={r} canManage={canManage} />;
    case "courses": return <Courses r={r} />;
    case "sources": return <Sources r={r} origin={origin} />;
    case "activity": return <Activity r={r} showLogins={isOwner} />;
    case "reports": return <Reports r={r} />;
    default: return <Overview r={r} />;
  }
}
