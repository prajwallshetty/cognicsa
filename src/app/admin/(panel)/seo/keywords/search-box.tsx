"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

/** Debounced server-side search: waits 300 ms after typing stops, then updates ?q= (page resets to 1). */
export function SearchBox({ placeholder = "Search keywords…" }: { placeholder?: string }) {
  const router = useRouter(), path = usePathname(), sp = useSearchParams();
  const [value, setValue] = useState(sp.get("q") ?? "");
  const [pending, start] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  function push(v: string) {
    const next = new URLSearchParams(sp.toString());
    if (v.trim()) next.set("q", v.trim()); else next.delete("q");
    next.delete("page");
    start(() => router.replace(`${path}${next.size ? `?${next}` : ""}`, { scroll: false }));
  }
  return (
    <div className="relative">
      <input type="search" value={value} aria-label="Search keywords" placeholder={placeholder}
        onChange={(e) => { setValue(e.target.value); clearTimeout(timer.current); const v = e.target.value; timer.current = setTimeout(() => push(v), 300); }}
        className="h-9 w-64 rounded-[10px] border border-line-strong bg-white px-3 text-sm outline-none focus:border-royal focus:ring-2 focus:ring-royal/20" />
      {pending && <span className="absolute right-3 top-2.5 h-4 w-4 animate-spin rounded-full border-2 border-royal border-t-transparent" aria-label="Searching" />}
    </div>
  );
}
