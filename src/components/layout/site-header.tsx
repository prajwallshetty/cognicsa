"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, ChevronDown } from "lucide-react";
import { mainNav } from "@/lib/site";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { MobileNav } from "./mobile-nav";

export function SiteHeader({ logo }: { logo: React.ReactNode }) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close any open dropdown on navigation.
  const [prevPath, setPrevPath] = useState(pathname);
  if (prevPath !== pathname) {
    setPrevPath(pathname);
    setOpen(null);
  }

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <header
      className={cn(
        "sticky top-0 z-50 w-full transition-[background-color,box-shadow,border-color] duration-500",
        scrolled
          ? "border-b border-line/80 bg-white/80 shadow-[0_8px_30px_-20px_rgb(16_27_53/0.25)] backdrop-blur-xl backdrop-saturate-150"
          : "border-b border-transparent bg-white/0",
      )}
    >
      <a
        href="#main"
        className="sr-only z-[60] rounded-full bg-navy-900 px-4 py-2 text-white focus:not-sr-only focus:absolute focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <div className="container-x flex h-[4.5rem] items-center justify-between gap-6">
        {logo}

        <nav aria-label="Main" className="hidden lg:block">
          <ul className="flex items-center gap-1" onMouseLeave={() => setOpen(null)}>
            {mainNav.map((item) => (
              <li
                key={item.href}
                className="relative"
                onMouseEnter={() => setOpen(item.children ? item.href : null)}
                onKeyDown={(e) => e.key === "Escape" && setOpen(null)}
                onBlur={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(null);
                }}
              >
                <div className="flex items-center">
                  <Link
                    href={item.href}
                    aria-current={pathname === item.href ? "page" : undefined}
                    className={cn(
                      "relative rounded-full px-3.5 py-2 text-[0.9375rem] font-medium transition-colors",
                      isActive(item.href) ? "text-navy-900" : "text-muted hover:text-navy-900",
                      item.children && "pr-1.5",
                    )}
                  >
                    {item.label}
                    {isActive(item.href) && (
                      <span aria-hidden className="absolute inset-x-3.5 -bottom-0.5 h-px bg-gradient-to-r from-cobalt to-sky" />
                    )}
                  </Link>
                  {item.children && (
                    <button
                      type="button"
                      aria-expanded={open === item.href}
                      aria-controls={`menu-${item.label}`}
                      aria-label={`${item.label} menu`}
                      onClick={() => setOpen(item.href)}
                      className="mr-1 rounded-full p-1 text-muted transition-colors hover:text-navy-900"
                    >
                      <ChevronDown className={cn("size-3.5 transition-transform duration-300", open === item.href && "rotate-180")} />
                    </button>
                  )}
                </div>

                {item.children && (
                  <div
                    id={`menu-${item.label}`}
                    className={cn(
                      "absolute top-full left-1/2 w-[23rem] -translate-x-1/2 pt-3 transition-[opacity,transform,visibility] duration-300",
                      open === item.href ? "visible translate-y-0 opacity-100" : "invisible -translate-y-1 opacity-0",
                    )}
                  >
                    <ul className="rounded-[var(--radius-lg)] border border-line bg-white p-2 shadow-lift">
                      {item.children.map((c) => (
                        <li key={c.href}>
                          <Link
                            href={c.href}
                            className="group flex items-start justify-between gap-4 rounded-[var(--radius-md)] px-4 py-3 transition-colors hover:bg-mist focus-visible:bg-mist"
                          >
                            <span>
                              <span className="block text-sm font-semibold text-navy-900">{c.label}</span>
                              {c.description && <span className="mt-0.5 block text-[0.8125rem] text-muted">{c.description}</span>}
                            </span>
                            <ArrowRight className="mt-0.5 size-4 shrink-0 -translate-x-1 text-royal opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100" />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-2">
          <Button asChild size="sm" className="hidden h-10 px-5 sm:inline-flex">
            <Link href="/contact">
              Let&apos;s Talk
              <ArrowRight className="transition-transform group-hover/btn:translate-x-0.5" />
            </Link>
          </Button>
          <MobileNav />
        </div>
      </div>
    </header>
  );
}
