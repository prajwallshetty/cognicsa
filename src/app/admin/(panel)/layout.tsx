import Link from "next/link";
import { Activity, BarChart3, LayoutDashboard, LayoutTemplate, LineChart, Settings, SlidersHorizontal, Bot, FileText, Gauge, Globe, KeyRound, Link2, LogOut, PlugZap, ScanSearch, Search, Timer, TrendingUp, Users, Radar, ShieldCheck, Wand2, Zap, Newspaper } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { can, roleLabels, type Capability, type Role } from "@/lib/auth/permissions";
import { logout } from "./actions";
import { MobileMenu } from "./mobile-menu";
import { PerfBeacon } from "@/components/admin/perf-beacon";

const nav: { href: string; label: string; icon: typeof Gauge; cap: Capability }[] = [
  { href: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard, cap: "seo.view" },
  { href: "/admin/cms", label: "Website CMS", icon: LayoutTemplate, cap: "cms.view" },
  { href: "/admin/seo", label: "SEO Engine", icon: Gauge, cap: "seo.view" },
  { href: "/admin/analytics", label: "Analytics", icon: LineChart, cap: "analytics.view" },
  { href: "/admin/seo/growth", label: "Growth engine", icon: TrendingUp, cap: "growth.view" },
  { href: "/admin/seo/agents", label: "Agents", icon: Bot, cap: "seo.view" },
  { href: "/admin/seo/ai-usage", label: "AI usage", icon: Gauge, cap: "seo.view" },
  { href: "/admin/seo/admin-performance", label: "Admin performance", icon: Activity, cap: "settings.credentials" },
  { href: "/admin/seo/keywords", label: "Keywords", icon: Search, cap: "seo.keywords" },
  { href: "/admin/seo/content", label: "Content", icon: FileText, cap: "content.edit" },
  { href: "/admin/seo/trending", label: "Trending blog", icon: Newspaper, cap: "content.edit" },
  { href: "/admin/seo/audit", label: "Site audit", icon: ScanSearch, cap: "seo.audit" },
  { href: "/admin/seo/integration-audit", label: "Integration audit", icon: ShieldCheck, cap: "seo.audit" },
  { href: "/admin/seo/tracking", label: "Tracking", icon: Radar, cap: "seo.audit" },
  { href: "/admin/seo/performance", label: "Core Web Vitals", icon: Zap, cap: "seo.audit" },
  { href: "/admin/seo/search-console", label: "Search Console", icon: Globe, cap: "seo.audit" },
  { href: "/admin/seo/visibility", label: "Visibility & brand", icon: Radar, cap: "seo.audit" },
  { href: "/admin/seo/optimizer", label: "Page optimizer", icon: Wand2, cap: "seo.optimizer" },
  { href: "/admin/seo/links", label: "Internal links", icon: Link2, cap: "seo.links" },
  { href: "/admin/seo/reports", label: "Reports", icon: BarChart3, cap: "seo.reports" },
  { href: "/admin/settings/integrations", label: "Integrations", icon: PlugZap, cap: "seo.view" },
  { href: "/admin/settings/environment", label: "Environment", icon: SlidersHorizontal, cap: "settings.credentials" },
  { href: "/admin/settings", label: "Settings", icon: Settings, cap: "seo.view" },
  { href: "/admin/seo/automations", label: "Automation", icon: Timer, cap: "seo.view" },
  { href: "/admin/seo/activity", label: "Activity", icon: Activity, cap: "seo.view" },
  { href: "/admin/users", label: "Users", icon: Users, cap: "settings.users" },
];

export default async function PanelLayout({ children }: LayoutProps<"/admin">) {
  const user = await requireUser();
  const items = nav.filter((n) => can(user.role as Role, n.cap));
  const links = (
    <ul className="space-y-0.5">
      {items.map((n) => (
        <li key={n.href}>
          <Link href={n.href} className="flex items-center gap-3 rounded-[10px] px-3 py-2 text-sm text-ink/80 transition-colors hover:bg-royal-soft hover:text-royal">
            <n.icon className="size-4" aria-hidden />{n.label}
          </Link>
        </li>
      ))}
    </ul>
  );
  const account = (
    <div className="border-t border-line p-4">
      <p className="truncate text-sm font-medium">{user.name}</p>
      <p className="truncate text-xs text-muted">{roleLabels[user.role as Role]}</p>
      <form action={logout} className="mt-3"><button className="inline-flex items-center gap-2 text-sm text-muted hover:text-navy-900"><LogOut className="size-4" aria-hidden />Sign out</button></form>
    </div>
  );
  return (
    <div className="lg:grid lg:grid-cols-[15rem_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-white lg:flex">
        <div className="flex h-14 items-center gap-2 border-b border-line px-4 font-display font-semibold"><KeyRound className="size-4 text-royal" aria-hidden />SEO Engine</div>
        <nav aria-label="Admin" className="flex-1 overflow-y-auto p-3">{links}</nav>
        {account}
      </aside>
      <div className="min-w-0">
        <MobileMenu>{links}{account}</MobileMenu>
        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:py-8">{children}</main>
        <PerfBeacon />
      </div>
    </div>
  );
}
