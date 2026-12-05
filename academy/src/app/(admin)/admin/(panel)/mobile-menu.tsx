"use client";

import { useState } from "react";
import { Menu, X } from "lucide-react";

export function MobileMenu({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="lg:hidden">
      <div className="flex h-14 items-center justify-between border-b border-line bg-white px-4">
        <span className="font-display font-semibold">SEO Engine</span>
        <button type="button" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen(!open)} className="inline-flex size-9 items-center justify-center rounded-full border border-line">
          {open ? <X className="size-4" /> : <Menu className="size-4" />}
        </button>
      </div>
      {open && <nav aria-label="Admin mobile" onClick={() => setOpen(false)} className="border-b border-line bg-white p-3">{children}</nav>}
    </div>
  );
}
