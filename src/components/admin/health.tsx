import { Badge } from "@/components/admin/ui";
import type { IntegrationCard, Status } from "@/lib/services/system/status";
import type { DbHealth } from "@/lib/services/system/health";

const tone: Record<Status, "ok" | "bad" | "muted" | "warn" | "info"> = { connected: "ok", error: "bad", not_configured: "muted", untested: "warn", partial: "warn" };
const text: Record<Status, string> = { connected: "Connected", error: "Error", not_configured: "Not configured", untested: "Saved, untested", partial: "Needs attention" };
const when = (iso: string | null) => (iso ? `${iso.slice(0, 16).replace("T", " ")} UTC` : "never");

export function StatusGrid({ cards }: { cards: IntegrationCard[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-status-grid>
      {cards.map((c) => (
        <div key={c.key} data-integration={c.key} data-status={c.status} className="rounded-[var(--radius-md)] border border-line bg-white p-4">
          <div className="flex items-start justify-between gap-2"><p className="text-sm font-medium text-navy-900">{c.label}</p><Badge tone={tone[c.status]}>{text[c.status]}</Badge></div>
          <p className="mt-2 text-xs break-words text-muted">{c.detail}</p>
          <p className="mt-1 text-[11px] text-subtle">{c.live ? "Checked just now" : c.checkedAt ? `Last checked ${when(c.checkedAt)}` : "Never checked"}</p>
        </div>
      ))}
    </div>
  );
}

export function DbCard({ h, detailed }: { h: DbHealth; detailed: boolean }) {
  if (!h.configured) return <p className="text-sm text-muted" data-db="missing"><strong className="text-navy-900">Database not configured.</strong> Set <code>DATABASE_URL</code> in the hosting environment, restart, then run <code>npm run db:migrate</code>.</p>;
  const p = h.postgres, m = p?.ok ? p.migrations : null;
  return (
    <dl className="grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3" data-db={p?.ok && h.prisma?.ok ? "ok" : "error"}>
      <div><dt className="text-xs text-muted">PostgreSQL</dt><dd>{p?.ok ? <Badge tone="ok">Connected · {p.version}</Badge> : <Badge tone="bad">Disconnected</Badge>}</dd></div>
      <div><dt className="text-xs text-muted">Prisma</dt><dd>{h.prisma?.ok ? <Badge tone="ok">Healthy · {h.prisma.latencyMs} ms</Badge> : <Badge tone="bad">Error</Badge>}</dd></div>
      <div><dt className="text-xs text-muted">Migrations</dt><dd>{!m ? "Unknown" : m.failed.length ? <Badge tone="bad">Failed: {m.failed.join(", ")}</Badge> : m.pending?.length ? <Badge tone="warn">{m.pending.length} pending</Badge> : m.pending ? <Badge tone="ok">{m.applied} applied, none pending</Badge> : <Badge tone="muted">{m.applied} applied (pending unknown here)</Badge>}</dd></div>
      <div><dt className="text-xs text-muted">Last successful check</dt><dd>{when(h.lastOkAt)}</dd></div>
      {detailed && <div><dt className="text-xs text-muted">Provider / host</dt><dd>{h.provider}{h.host ? ` · ${h.host}` : ""}{h.ssl ? " · SSL" : ""}</dd></div>}
      {detailed && m?.lastApplied && <div><dt className="text-xs text-muted">Latest migration</dt><dd className="break-all text-xs">{m.lastApplied}</dd></div>}
      {m?.pending?.length ? <div className="sm:col-span-2 lg:col-span-3 rounded-[10px] bg-[#fff4de] p-3 text-xs text-[#9a6200]">Pending: {m.pending.join(", ")}. Run <code>npm run db:migrate</code> (applies only new, non-destructive migrations). The app never runs migrations by itself.</div> : null}
      {p && !p.ok && <div className="sm:col-span-2 lg:col-span-3 rounded-[10px] bg-[#fdecec] p-3 text-xs text-danger">{p.error}</div>}
      {h.prisma && !h.prisma.ok && <div className="sm:col-span-2 lg:col-span-3 rounded-[10px] bg-[#fdecec] p-3 text-xs text-danger">Prisma: {h.prisma.error}</div>}
    </dl>
  );
}
