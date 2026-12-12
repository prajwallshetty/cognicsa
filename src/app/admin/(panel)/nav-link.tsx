"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** A sidebar link that marks itself current. The most specific matching link wins, so a parent never lights up with its child. */
export function NavLink({ href, all, children }: { href: string; all: string[]; children: React.ReactNode }) {
  const p = usePathname();
  const path = href.split("#")[0];
  const matches = (h: string) => { const x = h.split("#")[0]; return p === x || p.startsWith(`${x}/`); };
  const best = all.filter(matches).sort((a, b) => b.split("#")[0].length - a.split("#")[0].length)[0];
  const on = !href.includes("#") && best === href && matches(path);
  return (
    <Link
      href={href}
      aria-current={on ? "page" : undefined}
      className={`flex items-center gap-3 rounded-[10px] px-3 py-1.5 text-sm transition-colors hover:bg-royal-soft hover:text-royal ${on ? "bg-royal-soft font-medium text-royal" : "text-ink/80"}`}
    >
      {children}
    </Link>
  );
}
