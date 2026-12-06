"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowRight, Menu, X } from "lucide-react";
import { mainNav, site } from "@/lib/academy/site";
import { cn } from "@/lib/utils";
import { Button } from "@/components/website/ui/button";

export function MobileNav() {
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
          <div className="flex h-[4rem] items-center justify-between border-b border-line px-5">
            <Dialog.Title className="eyebrow text-muted">Menu</Dialog.Title>
            <Dialog.Close
              className="inline-flex size-10 items-center justify-center rounded-full border border-line text-navy-900 hover:border-navy-900"
              aria-label="Close menu"
            >
              <X className="size-5" />
            </Dialog.Close>
          </div>
          <nav aria-label="Mobile" className="flex-1 px-5 py-6">
            <ul className="space-y-1">
              {mainNav.map((item, i) => (
                <li key={item.href} className="animate-fade-up" style={{ animationDelay: `${0.05 + i * 0.04}s` }}>
                  <Link
                    href={item.href}
                    aria-current={pathname === item.href ? "page" : undefined}
                    className={cn(
                      "flex items-center justify-between rounded-[var(--radius-md)] py-3 font-display text-2xl font-semibold tracking-tight transition-colors",
                      pathname === item.href ? "text-royal" : "text-navy-900 hover:text-royal",
                    )}
                  >
                    {item.label}
                    <ArrowRight className="size-5 text-line-strong" />
                  </Link>
                  {item.children && (
                    <ul className="mb-3 ml-1 space-y-0.5 border-l border-line pl-4">
                      {item.children.map((c) => (
                        <li key={c.href}>
                          <Link href={c.href} className="block py-1.5 text-[0.9375rem] text-muted hover:text-navy-900">
                            {c.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          </nav>
          <div className="border-t border-line p-5">
            <Button asChild className="w-full" size="lg">
              <Link href="/admissions">
                Apply / Enquire <ArrowRight />
              </Link>
            </Button>
            <p className="mt-4 text-center text-sm text-muted">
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
