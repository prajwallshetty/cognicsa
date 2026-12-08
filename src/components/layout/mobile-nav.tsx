"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowRight, ChevronDown, Menu, X } from "lucide-react";
import { divisions, mainNav, site, type NavItem } from "@/lib/site";
import { cn } from "@/lib/utils";
import { contextForPath } from "@/lib/whatsapp";
import { Button } from "@/components/ui/button";
import { divisionIcons } from "@/components/navigation/division-switcher";
import { WhatsAppCta } from "@/components/whatsapp/whatsapp-cta";

const defaultPages = mainNav.filter((i) => !divisions.some((d) => d.href === i.href));
const defaultSubMenus = mainNav.filter((i) => i.children?.length);

export function MobileNav({ items }: { items?: NavItem[] }) {
  const pages = items ?? defaultPages, subMenus = items ? items.filter((i) => i.children?.length) : defaultSubMenus;
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const [prevPath, setPrevPath] = useState(pathname);
  if (prevPath !== pathname) {
    setPrevPath(pathname);
    setOpen(false);
  }

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button
          type="button"
          className="inline-flex size-10 items-center justify-center rounded-full border border-line bg-white text-navy-900 transition-colors hover:border-navy-900 lg:hidden"
          aria-label="Open menu"
        >
          <Menu className="size-5" />
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[70] bg-navy-950/40 backdrop-blur-sm data-[state=open]:animate-[fade-in_0.3s_ease-out]" />
        <Dialog.Content
          className="fixed inset-y-0 right-0 z-[80] flex w-full max-w-md flex-col overflow-y-auto bg-white shadow-lift data-[state=open]:animate-[sheet-in_0.5s_var(--ease-out-expo)]"
          aria-describedby={undefined}
        >
          <div className="flex h-[4rem] shrink-0 items-center justify-between border-b border-line px-5">
            <Dialog.Title className="eyebrow text-muted">Menu</Dialog.Title>
            <Dialog.Close
              className="inline-flex size-10 items-center justify-center rounded-full border border-line text-navy-900 hover:border-navy-900"
              aria-label="Close menu"
            >
              <X className="size-5" />
            </Dialog.Close>
          </div>

          <nav aria-label="Mobile" className="flex-1 px-5 py-6">
            <p className="font-mono text-[0.6875rem] tracking-[0.14em] text-subtle uppercase">Our divisions</p>
            <ul className="mt-3 space-y-2.5">
              {divisions.map((d, i) => {
                const Icon = divisionIcons[d.key];
                const on = pathname.startsWith(d.href);
                return (
                  <li key={d.key} className="animate-fade-up" style={{ animationDelay: `${0.04 + i * 0.04}s` }}>
                    <Link
                      href={d.href}
                      aria-current={pathname === d.href ? "page" : on ? "true" : undefined}
                      className={cn(
                        "flex items-center gap-4 rounded-[var(--radius-lg)] border p-4 transition-colors",
                        on ? "border-cobalt bg-royal-soft/60" : "border-line hover:border-line-strong hover:bg-mist",
                      )}
                    >
                      <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-[12px]", on ? "bg-cobalt text-white" : "bg-royal-soft text-royal")}>
                        <Icon className="size-5" strokeWidth={1.8} aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-display text-xl font-semibold text-navy-900">{d.short}</span>
                        <span className="block text-sm text-muted">{d.line}</span>
                      </span>
                      <ArrowRight className={cn("size-5", on ? "text-cobalt" : "text-line-strong")} aria-hidden />
                    </Link>
                  </li>
                );
              })}
            </ul>

            <ul className="mt-6 divide-y divide-line border-y border-line">
              {pages.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={pathname === item.href ? "page" : undefined}
                    className={cn("flex items-center justify-between py-3.5 text-lg font-semibold", pathname === item.href ? "text-royal" : "text-navy-900 hover:text-royal")}
                  >
                    {item.label}
                    <ArrowRight className="size-4 text-line-strong" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>

            <div className="mt-6 space-y-2">
              {subMenus.map((item) => (
                <details key={item.href} className="group rounded-[var(--radius-md)] border border-line" open={pathname.startsWith(item.href)}>
                  <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-[0.9375rem] font-semibold text-navy-900 [&::-webkit-details-marker]:hidden">
                    {item.label === "Academy" ? "Academy programmes" : `${item.label} services`}
                    <ChevronDown className="size-4 text-muted transition-transform group-open:rotate-180" aria-hidden />
                  </summary>
                  <ul className="border-t border-line px-2 py-2">
                    {item.children!.map((c) => (
                      <li key={c.href}>
                        <Link
                          href={c.href}
                          aria-current={pathname === c.href ? "page" : undefined}
                          className={cn("block rounded-[8px] px-2 py-2.5 text-[0.9375rem]", pathname === c.href ? "text-royal" : "text-muted hover:bg-mist hover:text-navy-900")}
                        >
                          {c.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </details>
              ))}
            </div>
          </nav>

          <div className="space-y-3 border-t border-line p-5">
            <Button asChild className="w-full" size="lg">
              <Link href="/contact">
                Let&apos;s Talk <ArrowRight />
              </Link>
            </Button>
            <WhatsAppCta context={contextForPath(pathname)} label="Chat on WhatsApp" placement="mobile_menu" className="w-full" />
            <p className="pt-1 text-center text-sm text-muted">
              <a href={`mailto:${site.contact.email}`} className="hover:text-navy-900">
                {site.contact.email}
              </a>
            </p>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
