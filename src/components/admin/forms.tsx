"use client";

import { useActionState, useEffect, useRef, startTransition } from "react";
import { useRouter } from "next/navigation";
import { useFormStatus } from "react-dom";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

type Res = { ok?: string; error?: string; data?: unknown } | null;

export function Submit({ children, className, variant = "primary", pendingText = "Working…" }: { children: React.ReactNode; className?: string; variant?: "primary" | "secondary" | "danger"; pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={cn(
        "inline-flex h-9 items-center justify-center gap-2 rounded-full px-4 text-sm font-medium transition-colors disabled:opacity-60",
        variant === "primary" && "bg-navy-900 text-white hover:bg-cobalt",
        variant === "secondary" && "border border-line-strong bg-white text-navy-900 hover:border-navy-900",
        variant === "danger" && "border border-danger/30 bg-white text-danger hover:bg-[#fdf3f3]",
        className,
      )}
    >
      {pending ? <><Loader2 className="size-3.5 animate-spin" aria-hidden />{pendingText}</> : children}
    </button>
  );
}

/** A form bound to a server action. `confirm` asks before running it (for deletions and other irreversible steps). */
export function ActionForm({ action, children, className, resetOnSuccess, onData, refreshOnSuccess, confirm }: { confirm?: string; refreshOnSuccess?: boolean; action: (prev: Res, fd: FormData) => Promise<Res>; children: React.ReactNode; className?: string; resetOnSuccess?: boolean; onData?: (d: unknown) => void }) {
  const [state, formAction] = useActionState(action, null as Res);
  const ref = useRef<HTMLFormElement>(null);
  const router = useRouter();
  useEffect(() => {
    if (state?.ok && resetOnSuccess) ref.current?.reset();
    // The confirmation is already on screen; the list behind it is refreshed in the background (the action did not wait for a re-render).
    if (state?.ok && refreshOnSuccess) startTransition(() => router.refresh());
    if (state?.data && onData) onData(state.data);
  }, [state, resetOnSuccess, onData, refreshOnSuccess, router]);
  return (
    <form ref={ref} action={formAction} className={className} onSubmit={confirm ? (e) => { if (!window.confirm(confirm)) e.preventDefault(); } : undefined}>
      {children}
      <div aria-live="polite" className="mt-2 empty:hidden">
        {state?.ok && <p className="flex items-start gap-2 text-sm text-success"><CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />{state.ok}</p>}
        {state?.error && <p role="alert" className="flex items-start gap-2 text-sm text-danger"><AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />{state.error}</p>}
      </div>
    </form>
  );
}
