"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import type { XrAudience } from "@/lib/content/xr-programme";

/** Who-should-join tabs: each audience shows its outcomes and the modules recommended for it. */
export function AudienceSelector({ audiences, modules }: { audiences: XrAudience[]; modules: string[] }) {
  const [active, setActive] = useState(0);
  const a = audiences[active] ?? audiences[0];
  if (!a) return null;
  return (
    <div className="mt-12">
      <div role="tablist" aria-label="Choose your profile" className="grid gap-2 sm:grid-cols-3">
        {audiences.map((x, i) => (
          <button
            key={x.name}
            role="tab"
            type="button"
            id={`xr-aud-tab-${i}`}
            aria-selected={i === active}
            aria-controls="xr-aud-panel"
            tabIndex={i === active ? 0 : -1}
            onClick={() => setActive(i)}
            onKeyDown={(e) => {
              if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
              const n = (i + (e.key === "ArrowRight" ? 1 : audiences.length - 1)) % audiences.length;
              setActive(n);
              document.getElementById(`xr-aud-tab-${n}`)?.focus();
            }}
            data-audience={x.key}
            className={cn(
              "rounded-[var(--radius-lg)] border px-5 py-4 text-left transition-all duration-300",
              i === active ? "border-royal bg-white shadow-soft ring-1 ring-royal/30" : "border-line bg-white/60 hover:border-royal/40",
            )}
          >
            <span className="font-mono text-[0.6875rem] tracking-[0.12em] text-subtle uppercase">Pathway {i + 1}</span>
            <span className="mt-1 block font-display text-lg font-semibold text-navy-900">{x.name}</span>
          </button>
        ))}
      </div>
      <div id="xr-aud-panel" role="tabpanel" aria-labelledby={`xr-aud-tab-${active}`} className="mt-4 grid gap-8 rounded-[var(--radius-xl)] border border-line bg-white p-7 shadow-soft sm:p-9 lg:grid-cols-2">
        <div>
          <p className="text-lg leading-relaxed text-ink">{a.summary}</p>
          <h3 className="mt-7 font-mono text-xs tracking-[0.12em] text-subtle uppercase">What you will achieve</h3>
          <ul className="mt-4 grid gap-3">
            {a.outcomes.map((o) => (
              <li key={o} className="flex items-start gap-2.5 text-ink">
                <Check className="mt-1 size-4 shrink-0 text-royal" aria-hidden /> {o}
              </li>
            ))}
          </ul>
        </div>
        {a.modules.length > 0 && (
          <div>
            <h3 className="font-mono text-xs tracking-[0.12em] text-subtle uppercase">Recommended modules</h3>
            <ol className="mt-4 grid gap-2">
              {a.modules.filter((n) => modules[n - 1]).map((n) => (
                <li key={n}>
                  <a href={`#module-${n}`} className="flex items-center gap-3 rounded-[var(--radius-md)] border border-line px-4 py-2.5 text-sm text-navy-900 transition-colors hover:border-royal/40 hover:text-royal">
                    <span className="font-mono text-xs text-royal">{String(n).padStart(2, "0")}</span> {modules[n - 1]}
                  </a>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </div>
  );
}
