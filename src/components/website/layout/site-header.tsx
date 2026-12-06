"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, ArrowUpRight, ChevronDown } from "lucide-react";
import { mainNav } from "@/lib/academy/site";
import { cn } from "@/lib/utils";
import { Button } from "@/components/website/ui/button";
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
        "sticky top-0 z-50 w-full border-b bg-white/85 backdrop-blur-xl backdrop-saturate-150 transition-[box-shadow,border-color] duration-500",
        scrolled ? "border-line shadow-[0_10px_30px_-24px_rgb(16_27_53/0.35)]" : "border-line/60",
      )}
    >
      <a
        href="#main"
        className="sr-only z-[60] rounded-full bg-navy-900 px-4 py-2 text-white focus:not-sr-only focus:absolute focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <div className="container-x flex h-16 items-center justify-between gap-6">
        {logo}

        <nav aria-label="Main" className="hidden lg:block">
          <ul className="flex items-center gap-0.5" onMouseLeave={() => setOpen(null)}>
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
                      "group/nav relative rounded-full px-3.5 py-2 text-[0.875rem] font-medium transition-colors",
                      isActive(item.href) ? "text-navy-900" : "text-muted hover:text-navy-900",
                      item.children && "pr-1",
                    )}
                  >
                    {item.label}
                    <span
                      aria-hidden
                      className={cn(
                        "absolute inset-x-3.5 -bottom-[1.0625rem] h-0.5 origin-left bg-royal transition-transform duration-300",
                        isActive(item.href) ? "scale-x-100" : "scale-x-0 group-hover/nav:scale-x-100",
                      )}
                    />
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
                      "absolute top-full left-1/2 w-[40rem] -translate-x-1/2 pt-4 transition-[opacity,transform,visibility] duration-300 ease-[var(--ease-out-expo)]",
                      open === item.href ? "visible translate-y-0 opacity-100" : "invisible -translate-y-1.5 opacity-0",
                    )}
                  >
                    <div className="grid grid-cols-[14rem_1fr] overflow-hidden rounded-[var(--radius-lg)] border border-line bg-white shadow-lift">
                      <div className="relative flex flex-col justify-between overflow-hidden bg-navy-900 p-6 text-white">
                        <div aria-hidden className="bg-grid-dark absolute inset-0 opacity-70" />
                        <div aria-hidden className="absolute -right-16 -bottom-16 size-40 rounded-full bg-royal/50 blur-3xl" />
                        <div className="relative">
                          <p className="font-mono text-[0.6875rem] tracking-[0.14em] text-sky uppercase">Cognicsa</p>
                          <p className="mt-1.5 font-display text-lg font-semibold">{item.label}</p>
                          <p className="mt-3 text-[0.8125rem] leading-relaxed text-white/65">{item.intro}</p>
                        </div>
                        <Link href={item.href} className="relative mt-6 inline-flex items-center gap-1.5 text-[0.8125rem] font-semibold text-white hover:text-sky">
                          Overview <ArrowRight className="size-3.5" aria-hidden />
                        </Link>
                      </div>
                      <ul className="p-2">
                        {item.children.map((c) => (
                          <li key={c.href}>
                            <Link
                              href={c.href}
                              className="group flex items-start justify-between gap-4 rounded-[var(--radius-md)] px-4 py-3 transition-colors hover:bg-mist focus-visible:bg-mist"
                            >
                              <span>
                                <span className="block text-sm font-semibold text-navy-900 group-hover:text-royal">{c.label}</span>
                                {c.description && <span className="mt-0.5 block text-[0.8125rem] text-muted">{c.description}</span>}
                              </span>
                              <ArrowUpRight className="mt-0.5 size-4 shrink-0 text-subtle transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-royal" />
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-2">
          <Button asChild size="sm" className="hidden h-10 px-5 sm:inline-flex">
            <Link href="/admissions">
              Apply / Enquire
              <ArrowRight className="transition-transform group-hover/btn:translate-x-0.5" />
            </Link>
          </Button>
          <MobileNav />
        </div>
      </div>
    </header>
  );
}
