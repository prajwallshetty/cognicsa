"use client";

import { useState } from "react";
import { fieldCls, labelCls } from "@/components/admin/ui";

/** Builds a tagged link so campaign traffic and the enquiries it produces can be attributed. Runs entirely in the browser. */
export function UtmBuilder({ origin }: { origin: string }) {
  const [v, setV] = useState({ path: "/academy/programmes/ai-finishing-school", source: "", medium: "", campaign: "" });
  const slug = (s: string) => s.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, "-").slice(0, 60);
  const q = new URLSearchParams(); if (v.source) q.set("utm_source", slug(v.source)); if (v.medium) q.set("utm_medium", slug(v.medium)); if (v.campaign) q.set("utm_campaign", slug(v.campaign));
  const url = `${origin}${v.path.startsWith("/") ? v.path : `/${v.path}`}${q.size ? `?${q}` : ""}`;
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.value });
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <label><span className={labelCls}>Page path</span><input className={fieldCls} value={v.path} onChange={set("path")} /></label>
      <label><span className={labelCls}>Source (e.g. instagram, newsletter)</span><input className={fieldCls} value={v.source} onChange={set("source")} /></label>
      <label><span className={labelCls}>Medium (e.g. social, email, cpc)</span><input className={fieldCls} value={v.medium} onChange={set("medium")} /></label>
      <label><span className={labelCls}>Campaign name</span><input className={fieldCls} value={v.campaign} onChange={set("campaign")} /></label>
      <p className="sm:col-span-2 rounded-[10px] bg-mist p-3 text-sm break-all" data-utm-url>{url}</p>
    </div>
  );
}
