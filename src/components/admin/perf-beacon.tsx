"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/** Reports this page's load time and Core Web Vitals once per view (on hide) with sendBeacon. Sends no personal data: route + numbers only. */
export function PerfBeacon() {
  const path = usePathname();
  useEffect(() => {
    const m: Record<string, number> = {};
    const obs: PerformanceObserver[] = [];
    const watch = (type: string, cb: (e: PerformanceEntry & Record<string, number>) => void, extra: Record<string, unknown> = {}) => {
      try { const o = new PerformanceObserver((l) => l.getEntries().forEach((e) => cb(e as never))); o.observe({ type, buffered: true, ...extra } as never); obs.push(o); } catch { /* unsupported */ }
    };
    watch("largest-contentful-paint", (e) => { m.LCP = e.startTime; });
    watch("paint", (e) => { if ((e as unknown as { name: string }).name === "first-contentful-paint") m.FCP = e.startTime; });
    let cls = 0; watch("layout-shift", (e) => { if (!(e as unknown as { hadRecentInput: boolean }).hadRecentInput) { cls += e.value; m.CLS = cls; } });
    watch("event", (e) => { m.INP = Math.max(m.INP ?? 0, e.duration); }, { durationThreshold: 40 });
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    let sent = false;
    const send = () => {
      if (sent) return; sent = true;
      const load = nav && nav.loadEventEnd > 0 ? nav.loadEventEnd : undefined;
      navigator.sendBeacon?.("/api/admin/perf", new Blob([JSON.stringify({ path, load, ttfb: nav?.responseStart, metrics: m })], { type: "application/json" }));
    };
    const onHide = () => { if (document.visibilityState === "hidden") send(); };
    document.addEventListener("visibilitychange", onHide); addEventListener("pagehide", send);
    return () => { document.removeEventListener("visibilitychange", onHide); removeEventListener("pagehide", send); obs.forEach((o) => o.disconnect()); send(); };
  }, [path]);
  return null;
}
