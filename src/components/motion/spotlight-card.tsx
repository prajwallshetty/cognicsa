"use client";

import { useCallback, type ComponentProps } from "react";
import { cn } from "@/lib/utils";

/**
 * Card with a soft, cursor-following highlight (pattern adapted from the
 * "spotlight card" family of components). Purely CSS-driven via --x/--y.
 */
export function SpotlightCard({ className, dark = false, ...props }: ComponentProps<"div"> & { dark?: boolean }) {
  const onMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--x", `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty("--y", `${e.clientY - r.top}px`);
  }, []);
  return <div onPointerMove={onMove} className={cn("spotlight", dark && "spotlight-dark", className)} {...props} />;
}
