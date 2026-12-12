"use client";

import Link from "next/link";
import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { CONSENT_KEY, readConsent, setActiveTags, track, type Consent } from "@/lib/analytics";
import type { TagIds } from "@/lib/seo/tracking";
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

/** Calls to action worth measuring: enquiry and contact links, and anything marked data-cta. WhatsApp has its own event. */
function ctaOf(target: EventTarget | null) {
  const el = (target as Element | null)?.closest?.("a, button");
  if (!el) return null;
  const marked = el.closest("[data-cta]")?.getAttribute("data-cta") ?? null;
  const href = el.getAttribute("href") ?? "";
  if (/wa\.me|whatsapp/i.test(href)) return null;
  const linkType = href.startsWith("tel:") ? "phone" : href.startsWith("mailto:") ? "email" : href ? "link" : "button";
  const path = linkType === "link" ? href.split("?")[0] : "";
  const isEnquiry = linkType === "phone" || linkType === "email" || /^\/contact\b|#(enquir|apply|register|contact)/i.test(href);
  if (!marked && !isEnquiry) return null;
  // Only the link's own path and its visible label: never the phone number or address in a tel:/mailto: link.
  return { cta_id: marked ?? undefined, cta_text: (el.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 60), link_type: linkType, link_path: path, page_path: location.pathname };
}

/** Tells the server, once per browser session, which tag containers really loaded (no visitor data is sent). */
function reportLoaded(ids: TagIds) {
  try {
    if (sessionStorage.getItem("cognicsa-tags-seen")) return;
  } catch {
    return;
  }
  let tries = 0, asked = false, ga4Ready = false;
  const timer = setInterval(() => {
    tries++;
    const gtmReady = !!ids.gtm && Object.keys(window.google_tag_manager ?? {}).includes(ids.gtm);
    // GA4 answers a "get" command only once its tag is running for that measurement ID, whether GTM or gtag.js loaded it.
    // The value itself is ignored and never sent anywhere.
    if (ids.ga4 && !asked && window.gtag && (gtmReady || !ids.gtm)) {
      asked = true;
      window.gtag("get", ids.ga4, "session_id", () => { ga4Ready = true; });
    }
    const settled = (!ids.gtm || gtmReady) && (!ids.ga4 || ga4Ready);
    if (!settled && tries < 30) return;
    clearInterval(timer);
    if (!gtmReady && !ga4Ready) return;
    try { sessionStorage.setItem("cognicsa-tags-seen", "1"); } catch {}
    const body = JSON.stringify({ gtm: gtmReady ? ids.gtm : null, ga4: ga4Ready && ids.ga4 ? [ids.ga4] : [] });
    navigator.sendBeacon?.("/api/tracking/seen", new Blob([body], { type: "application/json" }));
  }, 500);
}

/**
 * Loads Google Tag Manager (or GA4 directly when there is no container) and the Meta Pixel, each only if configured,
 * and only after the visitor accepts analytics cookies. The IDs come from the server (admin setting, then environment).
 */
export function Analytics({ ids }: { ids: TagIds }) {
  const pathname = usePathname();
  // undefined while rendering on the server, so the banner never flashes for returning visitors.
  const consent = useSyncExternalStore(subscribe, readConsent, () => undefined);
  const configured = Boolean(ids.ga4 || ids.gtm || ids.metaPixel);
  const { ga4, gtm, metaPixel } = ids;

  useEffect(() => setActiveTags(ids), [ids]);
  useEffect(() => captureAttribution(), [pathname]);

  // The Meta Pixel counts client-side navigations as page views; GA4 does so on its own (enhanced measurement).
  const prevPath = useRef(pathname);
  useEffect(() => {
    if (prevPath.current === pathname) return;
    prevPath.current = pathname;
    if (readConsent() === "granted") window.fbq?.("track", "PageView");
  }, [pathname]);

  const live = configured && consent === "granted";
  useEffect(() => {
    if (!live) return;
    const onClick = (e: MouseEvent) => { const c = ctaOf(e.target); if (c) track("cta_click", c); };
    document.addEventListener("click", onClick, { capture: true });
    if (gtm || ga4) reportLoaded(ids);
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, [live, gtm, ga4, ids]);

  if (!configured || consent === undefined) return null;
  if (consent === null) return <ConsentBanner />;
  if (consent === "denied") return null;

  // Tags load only after consent, so analytics storage is granted; advertising signals stay denied (the site runs no ads).
  const consentDefaults = `gtag('consent','default',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});`;
  return (
    <>
      {gtm && (
        <Script id="gtm" strategy="afterInteractive">
          {`(function(w,d,s,l,i){w[l]=w[l]||[];if(w.google_tag_manager&&w.google_tag_manager[i])return;w.gtag=w.gtag||function(){w[l].push(arguments)};var gtag=w.gtag;${consentDefaults}w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s);j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${gtm}');`}
        </Script>
      )}
      {/* With a GTM container, GA4 is configured inside it; loading gtag here too would count every page view twice. */}
      {ga4 && !gtm && (
        <>
          <Script id="ga4-config" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];window.gtag=window.gtag||function(){dataLayer.push(arguments)};var gtag=window.gtag;${consentDefaults}gtag('js',new Date());gtag('config','${ga4}');`}
          </Script>
          <Script id="ga4-lib" src={`https://www.googletagmanager.com/gtag/js?id=${ga4}`} strategy="afterInteractive" />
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
