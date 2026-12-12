import Link from "next/link";

/**
 * A call-to-action link. The site-wide analytics listener (components/analytics) reports clicks on any element with
 * `data-cta` as `cta_click` (consent-gated, no personal data), so the event is sent once and in the shared format.
 */
export function TrackedCta({ href, cta, className, children }: { href: string; cta: string; placement?: string; pageContext?: string; className?: string; children: React.ReactNode }) {
  return (
    <Link href={href} className={className} data-cta={cta}>
      {children}
    </Link>
  );
}
