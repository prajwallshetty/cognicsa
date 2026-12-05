"use client";

import { useEffect } from "react";

/** Remembers only the HOSTNAME of the first external referrer for this browser session, so an enquiry can later be attributed to organic search. No identifiers are stored. */
export function ReferrerCapture() {
  useEffect(() => {
    try {
      if (sessionStorage.getItem("cg_ref")) return;
      const r = document.referrer ? new URL(document.referrer).hostname : "";
      sessionStorage.setItem("cg_ref", r && r !== location.hostname ? r : "direct");
    } catch {}
  }, []);
  return null;
}
