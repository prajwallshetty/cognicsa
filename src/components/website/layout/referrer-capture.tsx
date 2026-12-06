"use client";

import { useEffect } from "react";

/** Remembers only the HOSTNAME of the first external referrer and any utm_source/utm_medium/utm_campaign tags for this browser session, so an enquiry can later be attributed to organic search. No identifiers are stored. */
export function ReferrerCapture() {
  useEffect(() => {
    try {
      if (sessionStorage.getItem("cg_ref")) return;
      // First-touch campaign tags (UTM) for this browser session. Only the three tag values are kept.
      const q = new URLSearchParams(location.search);
      const utm = ["utm_source", "utm_medium", "utm_campaign"].map((k) => (q.get(k) ?? "").slice(0, 60));
      if (utm.some(Boolean)) sessionStorage.setItem("cg_utm", JSON.stringify(utm));
      const r = document.referrer ? new URL(document.referrer).hostname : "";
      sessionStorage.setItem("cg_ref", r && r !== location.hostname ? r : "direct");
    } catch {}
  }, []);
  return null;
}
