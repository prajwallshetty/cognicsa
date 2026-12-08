"use client";

import Link from "next/link";
import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { CONSENT_KEY, analyticsConfigured, analyticsIds, readConsent, type Consent } from "@/lib/analytics";
import { captureAttribution } from "@/lib/attribution";

const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
function setConsent(v: Consent) {
  try {
    localStorage.setItem(CONSENT_KEY, v);
  } catch {}
  listeners.forEach((fn) => fn());
}

/**
 * Loads GA4, Google Tag Manager and the Meta Pixel — each only if its ID is configured, and only
 * after the visitor accepts analytics cookies. Also records campaign attribution for enquiries.
 */
export function Analytics() {
  const pathname = usePathname();
  // undefined while rendering on the server, so the banner never flashes for returning visitors.
  const consent = useSyncExternalStore(subscribe, readConsent, () => undefined);

  useEffect(() => captureAttribution(), [pathname]);

  // The Meta Pixel counts client-side navigations as page views; GA4 does so on its own.
  const prevPath = useRef(pathname);
  useEffect(() => {
    if (prevPath.current === pathname) return;
    prevPath.current = pathname;
    if (readConsent() === "granted") window.fbq?.("track", "PageView");
  }, [pathname]);

  if (!analyticsConfigured || consent === undefined) return null;
  if (consent === null) return <ConsentBanner />;
  if (consent === "denied") return null;

  const { ga4, gtm, metaPixel } = analyticsIds;
  return (
    <>
      {gtm && (
        <Script id="gtm" strategy="afterInteractive">
          {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s);j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${gtm}');`}
        </Script>
      )}
      {/* With a GTM container, GA4 is configured inside it; loading gtag here too would count every page view twice. */}
      {ga4 && !gtm && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${ga4}`} strategy="afterInteractive" />
          <Script id="ga4" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('js',new Date());gtag('config','${ga4}');`}
          </Script>
        </>
      )}
      {metaPixel && (
        <Script id="meta-pixel" strategy="afterInteractive">
          {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${metaPixel}');fbq('track','PageView');`}
        </Script>
      )}
    </>
  );
}

function ConsentBanner() {
  const [closing, setClosing] = useState(false);
  const choose = (v: Consent) => {
    setClosing(true);
    setConsent(v);
  };
  if (closing) return null;
  return (
    <div
      role="region"
      aria-label="Cookie consent"
      className="fixed bottom-4 left-4 z-40 max-w-sm animate-fade-up rounded-[var(--radius-lg)] border border-line bg-white p-5 shadow-lift max-sm:right-24"
    >
      <p className="text-sm leading-relaxed text-ink">
        We use analytics cookies to understand which pages help visitors and to measure our campaigns. They are only set if you accept.{" "}
        <Link href="/privacy" className="text-royal underline underline-offset-2">
          Privacy Policy
        </Link>
      </p>
      <div className="mt-4 flex gap-2">
        <Button size="sm" onClick={() => choose("granted")}>
          Accept
        </Button>
        <Button size="sm" variant="secondary" onClick={() => choose("denied")}>
          Decline
        </Button>
      </div>
    </div>
  );
}
