"use client";

import Script from "next/script";
import { useSyncExternalStore } from "react";
import { CONSENT_KEY, readConsent, trackingEnabled, type ConsentState } from "@/lib/academy/analytics";
import { Button } from "@/components/website/ui/button";
import Link from "next/link";

const GTM = process.env.NEXT_PUBLIC_GTM_ID;
const GA4 = process.env.NEXT_PUBLIC_GA4_ID;
const PIXEL = process.env.NEXT_PUBLIC_META_PIXEL_ID;

const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};
function setConsent(v: Exclude<ConsentState, null>) {
  try {
    localStorage.setItem(CONSENT_KEY, v);
  } catch {}
  listeners.forEach((l) => l());
}

/** Loads analytics only after consent, and shows a consent banner only when analytics is configured. */
export function Analytics() {
  const consent = useSyncExternalStore<ConsentState | "ssr">(subscribe, readConsent, () => "ssr");
  if (!trackingEnabled || consent === "ssr") return null;

  return (
    <>
      {consent === "granted" && (
        <>
          {GTM && (
            <Script id="gtm" strategy="afterInteractive">{`
              window.dataLayer=window.dataLayer||[];
              window.dataLayer.push({'gtm.start':new Date().getTime(),event:'gtm.js'});
              (function(){var s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtm.js?id=${GTM}';document.head.appendChild(s);})();
            `}</Script>
          )}
          {!GTM && GA4 && (
            <>
              <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA4}`} strategy="afterInteractive" />
              <Script id="ga4" strategy="afterInteractive">{`
                window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}
                window.gtag=gtag;gtag('js',new Date());gtag('config','${GA4}',{anonymize_ip:true});
              `}</Script>
            </>
          )}
          {PIXEL && (
            <Script id="meta-pixel" strategy="afterInteractive">{`
              !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
              fbq('init','${PIXEL}');fbq('track','PageView');
            `}</Script>
          )}
        </>
      )}
      {consent === null && (
        <div role="region" aria-label="Cookie consent" className="fixed inset-x-3 bottom-3 z-[60] mx-auto max-w-2xl rounded-[var(--radius-lg)] border border-line bg-white p-5 shadow-lift sm:bottom-5 sm:left-5 sm:mx-0">
          <p className="text-sm leading-relaxed text-ink">
            We use analytics cookies to understand how the site is used and improve it. They load only if you accept.{" "}
            <Link href="/privacy" className="text-royal underline underline-offset-2">Privacy Policy</Link>
          </p>
          <div className="mt-4 flex gap-3">
            <Button size="sm" variant="brand" onClick={() => setConsent("granted")}>Accept analytics</Button>
            <Button size="sm" variant="secondary" onClick={() => setConsent("denied")}>Decline</Button>
          </div>
        </div>
      )}
    </>
  );
}
