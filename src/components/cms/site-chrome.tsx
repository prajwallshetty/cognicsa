import { Suspense } from "react";
import Link from "next/link";
import { SiteHeader } from "@/components/layout/site-header";
import { publicMenu } from "@/lib/cms/menus";
import { getCmsSettings } from "@/lib/cms/settings";
import { safeUrl } from "@/lib/cms/sections";
import type { NavItem } from "@/lib/site";

const toNav = (l: NonNullable<Awaited<ReturnType<typeof publicMenu>>>): NavItem[] => l.map((i) => ({ label: i.label, href: i.href, children: i.children.length ? i.children.map((c) => ({ label: c.label, href: c.href })) : undefined }));

async function LiveHeader({ logo }: { logo: React.ReactNode }) {
  const [header, mobile] = await Promise.all([publicMenu("header"), publicMenu("mobile")]);
  return <SiteHeader logo={logo} nav={header ? toNav(header) : undefined} mobileNav={mobile ? toNav(mobile) : header ? toNav(header) : undefined} />;
}

/** The built-in header renders (from the cached menu lookup); a live CMS header/mobile menu replaces its links once resolved (cached, tag-invalidated). With no live menu nothing changes. */
export function CmsHeader({ logo }: { logo: React.ReactNode }) {
  // The header reads the URL (usePathname), so on on-demand routes it must sit inside a Suspense boundary itself.
  return <Suspense fallback={null}><LiveHeader logo={logo} /></Suspense>;
}

async function Bar() {
  const s = await getCmsSettings();
  if (!s.announcement.enabled || !s.announcement.text) return null;
  const href = safeUrl(s.announcement.href);
  const inner = <span>{s.announcement.text}</span>;
  return <div role="region" aria-label="Announcement" className="bg-navy-900 px-4 py-2 text-center text-sm text-white">{href ? <Link href={href} className="underline-offset-4 hover:underline">{inner}</Link> : inner}</div>;
}
export const CmsAnnouncement = () => <Suspense fallback={null}><Bar /></Suspense>;

async function FooterLinks() {
  const m = await publicMenu("footer");
  if (!m?.length) return null;
  return (
    <nav aria-label="More links" className="border-t border-white/10 py-6"><ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm">{m.map((l) => <li key={l.href + l.label}><Link href={l.href} className="text-white/60 hover:text-white" {...(l.external && /^https?:/.test(l.href) ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{l.label}</Link></li>)}</ul></nav>
  );
}
export const CmsFooterLinks = () => <Suspense fallback={null}><FooterLinks /></Suspense>;
