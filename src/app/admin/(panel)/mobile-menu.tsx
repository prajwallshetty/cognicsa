"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";

/** Below the lg breakpoint the sidebar becomes a drawer: it closes on navigation, on Escape and on the backdrop. */
export function MobileMenu({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState<string | null>(null);
  const path = usePathname();
  // Close after navigating (state derived from the path, not set in an effect).
  if (open && at !== null && at !== path) { setOpen(false); setAt(null); }
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [open]);
  return (
    <div className="lg:hidden">
      <div className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-white px-4">
        <span className="font-display font-semibold">Cognicsa Admin</span>
        <button type="button" aria-label="Open menu" aria-expanded={open} aria-controls="admin-drawer" onClick={() => { setOpen(true); setAt(path); }} className="inline-flex size-9 items-center justify-center rounded-full border border-line">
          <Menu className="size-4" aria-hidden />
        </button>
      </div>
      {open && (
        <div className="fixed inset-0 z-50">
          <button type="button" aria-label="Close menu" tabIndex={-1} className="absolute inset-0 bg-navy-900/40" onClick={() => setOpen(false)} />
          <div id="admin-drawer" role="dialog" aria-modal="true" aria-label="Admin navigation" className="absolute inset-y-0 left-0 flex w-[min(20rem,88vw)] flex-col bg-white shadow-lift">
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-line px-4">
              <span className="font-display font-semibold">Cognicsa Admin</span>
              <button type="button" aria-label="Close menu" onClick={() => setOpen(false)} className="inline-flex size-9 items-center justify-center rounded-full border border-line"><X className="size-4" aria-hidden /></button>
            </div>
            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">{children}</div>
          </div>
        </div>
      )}
    </div>
  );
}
