import { Activity, BarChart3, LayoutDashboard, LayoutTemplate, LineChart, Settings, SlidersHorizontal, Bot, FileText, Gauge, Globe, KeyRound, Link2, LogOut, PlugZap, ScanSearch, Search, Timer, TrendingUp, Users, Radar, ShieldCheck, Wand2, Zap, Newspaper, Files, Briefcase, GraduationCap, Image as ImageIcon, Menu, ClipboardList, Inbox, PenLine, Tags, Sparkles, HardDrive, Cpu } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { can, roleLabels, type Capability, type Role } from "@/lib/auth/permissions";
import { logout } from "./actions";
import { MobileMenu } from "./mobile-menu";
import { NavLink } from "./nav-link";
import { PerfBeacon } from "@/components/admin/perf-beacon";

type Item = { href: string; label: string; icon: typeof Gauge; cap: Capability };

// One entry per destination, grouped by job. Pages reached from inside these (CMS tabs, record editors) are not repeated.
const groups: { label: string; items: Item[] }[] = [
  { label: "Overview", items: [
    { href: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard, cap: "seo.view" },
    { href: "/admin/analytics", label: "Analytics", icon: LineChart, cap: "analytics.view" },
    { href: "/admin/seo/activity", label: "Activity", icon: Activity, cap: "seo.view" },
  ] },
  { label: "Website Management", items: [
    { href: "/admin/cms", label: "CMS overview", icon: LayoutTemplate, cap: "cms.view" },
    { href: "/admin/cms/pages", label: "Pages", icon: Files, cap: "cms.view" },
    { href: "/admin/cms/blog", label: "Blog posts", icon: FileText, cap: "cms.view" },
    { href: "/admin/cms/service", label: "Services", icon: Briefcase, cap: "cms.view" },
    { href: "/admin/cms/course", label: "Courses", icon: GraduationCap, cap: "cms.view" },
    { href: "/admin/cms/media", label: "Media", icon: ImageIcon, cap: "cms.view" },
    { href: "/admin/cms/navigation", label: "Menus", icon: Menu, cap: "cms.view" },
    { href: "/admin/cms/forms", label: "Forms", icon: ClipboardList, cap: "cms.forms" },
    { href: "/admin/cms/submissions", label: "Submissions", icon: Inbox, cap: "cms.submissions" },
  ] },
  { label: "SEO & Growth", items: [
    { href: "/admin/seo", label: "SEO Engine", icon: Gauge, cap: "seo.view" },
    { href: "/admin/seo/growth", label: "Growth engine", icon: TrendingUp, cap: "growth.view" },
    { href: "/admin/seo/trending", label: "AI Blog Automation", icon: Newspaper, cap: "content.edit" },
    { href: "/admin/seo/content", label: "AI articles", icon: PenLine, cap: "content.edit" },
    { href: "/admin/seo/keywords", label: "Keywords", icon: Search, cap: "seo.keywords" },
    { href: "/admin/seo/agents", label: "Agents", icon: Bot, cap: "seo.view" },
    { href: "/admin/seo/audit", label: "Site audit", icon: ScanSearch, cap: "seo.audit" },
    { href: "/admin/seo/optimizer", label: "Page optimizer", icon: Wand2, cap: "seo.optimizer" },
    { href: "/admin/seo/links", label: "Internal links", icon: Link2, cap: "seo.links" },
    { href: "/admin/seo/performance", label: "Core Web Vitals", icon: Zap, cap: "seo.audit" },
    { href: "/admin/seo/visibility", label: "Visibility & brand", icon: Radar, cap: "seo.audit" },
    { href: "/admin/seo/reports", label: "Reports", icon: BarChart3, cap: "seo.reports" },
  ] },
  { label: "Integrations", items: [
    { href: "/admin/settings/integrations", label: "All integrations", icon: PlugZap, cap: "seo.view" },
    { href: "/admin/seo/tracking", label: "Tag Manager & GA4", icon: Tags, cap: "seo.audit" },
    { href: "/admin/seo/search-console", label: "Search Console", icon: Globe, cap: "seo.audit" },
    { href: "/admin/settings/integrations#providers", label: "AI providers", icon: Sparkles, cap: "seo.view" },
    { href: "/admin/settings/integrations#services", label: "Storage & email", icon: HardDrive, cap: "seo.view" },
    { href: "/admin/seo/integration-audit", label: "Integration audit", icon: ShieldCheck, cap: "seo.audit" },
  ] },
  { label: "System", items: [
    { href: "/admin/settings", label: "Settings", icon: Settings, cap: "seo.view" },
    { href: "/admin/seo/automations", label: "Automation", icon: Timer, cap: "seo.view" },
    { href: "/admin/seo/ai-usage", label: "AI usage", icon: Cpu, cap: "seo.view" },
    { href: "/admin/seo/admin-performance", label: "Admin performance", icon: Activity, cap: "settings.credentials" },
    { href: "/admin/settings/environment", label: "Environment", icon: SlidersHorizontal, cap: "settings.credentials" },
    { href: "/admin/users", label: "Users", icon: Users, cap: "settings.users" },
  ] },
];

export default async function PanelLayout({ children }: LayoutProps<"/admin">) {
  const user = await requireUser();
  const visible = groups.map((g) => ({ ...g, items: g.items.filter((n) => can(user.role as Role, n.cap)) })).filter((g) => g.items.length);
  const all = visible.flatMap((g) => g.items.map((n) => n.href));
  const links = (
    <div className="space-y-4">
      {visible.map((g) => (
        <section key={g.label} aria-labelledby={`nav-${g.label}`}>
          <h2 id={`nav-${g.label}`} className="px-3 pb-1 font-mono text-[0.625rem] tracking-[0.12em] text-subtle uppercase">{g.label}</h2>
          <ul className="space-y-0.5">
            {g.items.map((n) => (
              <li key={n.href}>
                <NavLink href={n.href} all={all}><n.icon className="size-4 shrink-0" aria-hidden />{n.label}</NavLink>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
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
        <div className="flex h-14 items-center gap-2 border-b border-line px-4 font-display font-semibold"><KeyRound className="size-4 text-royal" aria-hidden />Cognicsa Admin</div>
        <nav aria-label="Admin" className="flex-1 overflow-y-auto p-3">{links}</nav>
        {account}
      </aside>
      <div className="min-w-0">
        <MobileMenu><nav aria-label="Admin" className="flex-1 p-3">{links}</nav>{account}</MobileMenu>
        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:py-8">{children}</main>
        <PerfBeacon />
      </div>
    </div>
  );
}
