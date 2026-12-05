"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { fetchLive } from "@/app/(admin)/admin/(panel)/analytics/actions";

type Live = { fetchedAt: string; activeUsers: number; pages: { name: string; users: number; views: number }[]; devices: { name: string; users: number }[]; countries: { name: string; users: number }[]; events: { name: string; minutesAgo: number; count: number }[]; sources: { name: string; users: number }[] | null; sourcesError: string | null };

const List = ({ title, rows, empty }: { title: string; rows: { name: string; users: number }[]; empty: string }) => (
  <div><h3 className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">{title}</h3>{rows.length ? <ul className="space-y-1 text-sm">{rows.map((r) => <li key={r.name} className="flex justify-between gap-3"><span className="truncate">{r.name}</span><strong>{r.users}</strong></li>)}</ul> : <p className="text-sm text-subtle">{empty}</p>}</div>
);

/** Live visitors straight from GA4 Realtime (last ~30 minutes). Refreshes every 30 s while the tab is visible. */
export function LiveVisitors() {
  const [data, setData] = useState<Live | null>(null), [error, setError] = useState<string | null>(null), [pending, start] = useTransition();
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);
  const load = useCallback(() => start(async () => { const r = await fetchLive(); if (r?.data) { setData(r.data as Live); setError(null); } else setError(r?.error ?? "Unavailable"); }), []);
  useEffect(() => {
    load();
    timer.current = setInterval(() => { if (document.visibilityState === "visible") load(); }, 30_000);
    return () => clearInterval(timer.current);
  }, [load]);
  return (
    <div data-live>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm"><span className="relative flex size-2.5"><span className={`absolute inline-flex size-full rounded-full ${data && !error ? "animate-ping bg-success/60" : ""}`} /><span className={`relative inline-flex size-2.5 rounded-full ${data && !error ? "bg-success" : "bg-line-strong"}`} /></span><strong className="text-navy-900">Live</strong><span className="text-muted">GA4 Realtime, last 30 minutes{data ? ` · fetched ${new Date(data.fetchedAt).toLocaleTimeString("en-GB", { timeZone: "UTC" })} UTC` : ""}</span></p>
        <button type="button" onClick={load} disabled={pending} className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line-strong px-3 text-xs font-medium hover:border-navy-900 disabled:opacity-60">{pending ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <RefreshCw className="size-3.5" aria-hidden />}Refresh</button>
      </div>
      {error && <div role="alert" className="rounded-[10px] border border-danger/30 bg-[#fdf3f3] p-3 text-sm text-danger" data-live-error>Live data unavailable: {error}</div>}
      {!data && !error && <div className="h-24 animate-pulse rounded-[10px] bg-cloud" aria-label="Loading live data" />}
      {data && (
        <div className={error ? "opacity-50" : ""}>
          <p className="mb-4 font-display text-4xl font-semibold text-navy-900" data-live-active>{data.activeUsers}<span className="ml-2 text-sm font-normal text-muted">active visitors</span></p>
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            <List title="Pages being viewed now" rows={data.pages} empty="No active pages" />
            <div>{data.sources ? <List title="Traffic sources (first visit source)" rows={data.sources} empty="No sources" /> : <><h3 className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">Traffic sources</h3><p className="text-sm text-subtle">Not available from Realtime: {data.sourcesError}</p></>}</div>
            <List title="Devices" rows={data.devices} empty="No devices" />
            <List title="Countries" rows={data.countries} empty="No countries" />
            <div className="md:col-span-2"><h3 className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">Recent events</h3>{data.events.length ? <ul className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">{data.events.map((e, i) => <li key={i} className="flex justify-between gap-3"><span className="truncate">{e.name}</span><span className="text-muted">{e.count}× · {e.minutesAgo === 0 ? "just now" : `${e.minutesAgo} min ago`}</span></li>)}</ul> : <p className="text-sm text-subtle">No events in the last 30 minutes.</p>}</div>
          </div>
          <p className="mt-3 text-xs text-subtle">GA4 Realtime has no landing-page dimension, so “top active landing pages” are the pages currently being viewed above. Only visitors who accepted analytics cookies appear.</p>
        </div>
      )}
    </div>
  );
}
