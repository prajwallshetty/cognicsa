import { cn } from "@/lib/utils";

export function Panel({ title, description, action, children, className }: { title?: string; description?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-[var(--radius-lg)] border border-line bg-white p-5 sm:p-6", className)}>
      {(title || action) && (
        <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            {title && <h2 className="font-display text-lg font-semibold tracking-tight">{title}</h2>}
            {description && <p className="mt-1 max-w-2xl text-sm text-muted">{description}</p>}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, sub, unavailable }: { label: string; value?: React.ReactNode; sub?: React.ReactNode; unavailable?: string }) {
  return (
    <div className="rounded-[var(--radius-md)] border border-line bg-white p-4">
      <p className="text-xs font-medium tracking-wide text-muted uppercase">{label}</p>
      {unavailable ? <p className="mt-2 text-sm text-subtle">{unavailable}</p> : <p className="mt-1 font-display text-2xl font-semibold tracking-tight text-navy-900">{value}</p>}
      {sub && !unavailable && <p className="mt-1 text-xs text-muted">{sub}</p>}
    </div>
  );
}

const tones = { ok: "bg-[#e7f6ee] text-success", warn: "bg-[#fff4de] text-[#9a6200]", bad: "bg-[#fdecec] text-danger", info: "bg-royal-soft text-royal", muted: "bg-cloud text-muted" };
export function Badge({ tone = "muted", children }: { tone?: keyof typeof tones; children: React.ReactNode }) {
  return <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium", tones[tone])}>{children}</span>;
}

export const severityTone = (s: string) => (s === "CRITICAL" ? "bad" : s === "HIGH" ? "warn" : s === "MEDIUM" ? "info" : "muted") as keyof typeof tones;

/** Explicit label used wherever a figure cannot be shown because the source is not connected. */
export function NotConnected({ what, hint }: { what: string; hint?: string }) {
  return (
    <div className="rounded-[var(--radius-md)] border border-dashed border-line-strong bg-mist p-4 text-sm text-muted">
      <strong className="font-semibold text-navy-900">{what} unavailable.</strong> {hint ?? "Connect the integration to see real data."}
    </div>
  );
}

export function PageTitle({ title, description, children }: { title: string; description?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
        {description && <p className="mt-1 max-w-3xl text-sm text-muted">{description}</p>}
      </div>
      {children}
    </div>
  );
}

export const th = "px-3 py-2 text-left text-xs font-semibold tracking-wide text-muted uppercase";
export const td = "px-3 py-2.5 align-top text-sm";
export function Table({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("overflow-x-auto rounded-[var(--radius-md)] border border-line", className)}><table className="w-full min-w-[32rem] divide-y divide-line">{children}</table></div>;
}

export const fieldCls = "h-9 w-full rounded-[10px] border border-line-strong bg-white px-3 text-sm outline-none focus:border-royal focus:ring-2 focus:ring-royal/20";
export const labelCls = "mb-1 block text-xs font-medium text-muted";

export function Sparkline({ values, className }: { values: number[]; className?: string }) {
  if (values.length < 2) return null;
  const max = Math.max(...values, 1), W = 300, H = 56;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * W},${H - 4 - (v / max) * (H - 8)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={cn("h-14 w-full", className)} aria-hidden preserveAspectRatio="none">
      <polyline points={pts} fill="none" stroke="#244dd8" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
