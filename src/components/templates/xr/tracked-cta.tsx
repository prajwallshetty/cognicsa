"use client";

import Link from "next/link";
import { track } from "@/lib/analytics";

/** A link that reports a `cta_click` (consent-gated, no personal data) before navigating. */
export function TrackedCta({ href, cta, placement, pageContext, className, children }: { href: string; cta: string; placement: string; pageContext: string; className?: string; children: React.ReactNode }) {
  return (
    <Link href={href} className={className} data-cta={cta} onClick={() => track("cta_click", { cta, placement, page_context: pageContext })}>
      {children}
    </Link>
  );
}
