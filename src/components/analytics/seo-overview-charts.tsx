"use client";

import { useState } from "react";
import { LineChart } from "./charts";
import { Donut } from "./viz";

export function TrafficOverviewChart({
  labels,
  users,
  sessions,
  organic,
  hasGa,
}: {
  labels: string[];
  users: number[];
  sessions: number[];
  organic: number[];
  hasGa: boolean;
}) {
  const [show, setShow] = useState({ users: true, sessions: true, organic: true });

  const series = [
    ...(show.sessions ? [{ name: "Sessions", values: sessions, color: "#244dd8" }] : []),
    ...(show.users ? [{ name: "Users", values: users, color: "#0b1b4d" }] : []),
    ...(show.organic ? [{ name: "Organic sessions", values: organic, color: "#17a2b8" }] : []),
  ];

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Traffic metrics">
        {([
          ["sessions", "Sessions"],
          ["users", "Users"],
          ["organic", "Organic sessions"],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setShow((prev) => ({ ...prev, [key]: !prev[key] }))}
            aria-pressed={show[key]}
            className={`rounded-full px-3 py-1 text-xs font-medium transition ${
              show[key] ? "bg-navy-900 text-white" : "bg-cloud text-muted hover:text-navy-900"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {hasGa ? (
        <LineChart labels={labels} series={series.length ? series : [{ name: "Sessions", values: sessions }]} empty="No GA4 traffic recorded in this period." />
      ) : (
        <div className="grid h-[240px] place-items-center rounded-[10px] border border-dashed border-line-strong bg-mist text-center text-sm text-muted">
          GA4 is not connected or has no synced data for this period.
        </div>
      )}
    </div>
  );
}

export function SearchPerformanceChart({
  labels,
  clicks,
  impressions,
  hasGsc,
}: {
  labels: string[];
  clicks: number[];
  impressions: number[];
  hasGsc: boolean;
}) {
  const [mode, setMode] = useState<"clicks" | "impressions" | "both">("both");

  const series =
    mode === "clicks"
      ? [{ name: "Clicks", values: clicks, color: "#244dd8" }]
      : mode === "impressions"
        ? [{ name: "Impressions", values: impressions, color: "#0b1b4d" }]
        : [
            { name: "Clicks", values: clicks, color: "#244dd8" },
            { name: "Impressions", values: impressions, color: "#9db3f0" },
          ];

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Search Console metrics">
        {([
          ["both", "Clicks & Impressions"],
          ["clicks", "Clicks"],
          ["impressions", "Impressions"],
        ] as const).map(([k, l]) => (
          <button
            key={k}
            type="button"
            onClick={() => setMode(k)}
            aria-pressed={mode === k}
            className={`rounded-full px-3 py-1 text-xs font-medium transition ${
              mode === k ? "bg-royal text-white" : "bg-cloud text-muted hover:text-navy-900"
            }`}
          >
            {l}
          </button>
        ))}
      </div>
      {hasGsc ? (
        <LineChart labels={labels} series={series} empty="No Search Console data recorded in this period." />
      ) : (
        <div className="grid h-[240px] place-items-center rounded-[10px] border border-dashed border-line-strong bg-mist text-center text-sm text-muted">
          Google Search Console is not connected or has no synced data for this period.
        </div>
      )}
    </div>
  );
}

export function TrafficSourcesDonut({
  items,
  hasGa,
}: {
  items: { key: string; value: number }[];
  hasGa: boolean;
}) {
  if (!hasGa) {
    return (
      <div className="grid h-[180px] place-items-center rounded-[10px] border border-dashed border-line-strong bg-mist text-center text-sm text-muted">
        Not configured — connect and sync GA4 to see channel breakdown.
      </div>
    );
  }
  return <Donut items={items} label="Traffic sources" />;
}
