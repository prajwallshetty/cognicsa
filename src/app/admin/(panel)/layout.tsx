import { LayoutDashboard, LayoutTemplate, Settings, KeyRound, LogOut, Image as ImageIcon, Inbox, Sparkles } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { can, roleLabels, type Capability, type Role } from "@/lib/auth/permissions";
import { logout } from "./actions";
import { MobileMenu } from "./mobile-menu";
import { NavLink } from "./nav-link";
import { PerfBeacon } from "@/components/admin/perf-beacon";

type Item = { href: string; label: string; icon: typeof LayoutDashboard; cap: Capability };

// Clean, focused primary navigation. All SEO tools remain accessible inside /admin/seo → Advanced Settings.
const groups: { label: string; items: Item[] }[] = [
  {
    label: "Main",
    items: [
      { href: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard, cap: "seo.view" },
      { href: "/admin/seo", label: "SEO Automation", icon: Sparkles, cap: "seo.view" },
      { href: "/admin/cms", label: "CMS / Content", icon: LayoutTemplate, cap: "cms.view" },
      { href: "/admin/cms/media", label: "Media", icon: ImageIcon, cap: "cms.view" },
      { href: "/admin/cms/submissions", label: "Enquiries / Leads", icon: Inbox, cap: "cms.submissions" },
      { href: "/admin/settings", label: "Settings", icon: Settings, cap: "seo.view" },
    ],
  },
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
