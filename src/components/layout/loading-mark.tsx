"use client";

import { GlassIconReveal } from "@/components/ui/liquid-glass-logo-reveal";
import { cn } from "@/lib/utils";

/** The liquid-glass reveal with the Cognicsa mark in its own colours. */
export function LoadingMark({ loop = true, className }: { loop?: boolean; className?: string }) {
  return (
    <GlassIconReveal
      logo="/brand/cognicsa-mark-loader.png"
      label="Loading Cognicsa"
      background="#ffffff"
      originalColors
      logoScale={0.6}
      finalScale={0.8}
      speed={1.5}
      loop={loop}
      tuning={{ startZoom: 2.3 }}
      className={cn("cursor-default", className)}
    />
  );
}
