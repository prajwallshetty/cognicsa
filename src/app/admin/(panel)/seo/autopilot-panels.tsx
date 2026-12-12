"use client";

import { useActionState } from "react";
import { RotateCcw } from "lucide-react";
import { rollbackPageAction, saveAutopilotSettingsAction } from "./campaign-actions";
import { fieldCls } from "@/components/admin/ui";

export function RollbackButton({ path }: { path: string }) {
  const [state, action, pending] = useActionState(rollbackPageAction, null);
  return (
    <form action={action} className="inline-flex items-center gap-2">
      <input type="hidden" name="path" value={path} />
      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-7 items-center gap-1 rounded-[7px] border border-line-strong bg-white px-2.5 text-xs font-medium text-navy-900 hover:bg-mist disabled:opacity-60"
      >
        <RotateCcw className="size-3" aria-hidden />
        {pending ? "Reverting..." : "Rollback"}
      </button>
      {state?.ok && <span className="text-xs text-success">Reverted</span>}
      {state?.error && <span className="text-xs text-danger">{state.error}</span>}
    </form>
  );
}

export function AutopilotSettingsForm({
  qualityThreshold,
  maxBlogsPerRun,
  maxPagesPerRun,
}: {
  qualityThreshold: number;
  maxBlogsPerRun: number;
  maxPagesPerRun: number;
}) {
  const [state, action, pending] = useActionState(saveAutopilotSettingsAction, null);
  return (
    <form action={action} className="flex flex-wrap items-end gap-4">
      <div>
        <label htmlFor="qualityThreshold" className="mb-1 block text-xs font-medium text-muted">
          Auto-publish quality gate (50–95)
        </label>
        <input id="qualityThreshold" name="qualityThreshold" type="number" min={50} max={95} defaultValue={qualityThreshold} className={`${fieldCls} w-28`} />
      </div>
      <div>
        <label htmlFor="maxBlogsPerRun" className="mb-1 block text-xs font-medium text-muted">
          Max blogs / run (0–3)
        </label>
        <input id="maxBlogsPerRun" name="maxBlogsPerRun" type="number" min={0} max={3} defaultValue={maxBlogsPerRun} className={`${fieldCls} w-28`} />
      </div>
      <div>
        <label htmlFor="maxPagesPerRun" className="mb-1 block text-xs font-medium text-muted">
          Max page updates / run (0–2)
        </label>
        <input id="maxPagesPerRun" name="maxPagesPerRun" type="number" min={0} max={2} defaultValue={maxPagesPerRun} className={`${fieldCls} w-28`} />
      </div>
      <button
        type="submit"
        disabled={pending}
        className="h-9 rounded-[10px] bg-navy-900 px-4 text-xs font-semibold text-white hover:bg-navy-900/90 disabled:opacity-60"
      >
        {pending ? "Saving..." : "Save autopilot settings"}
      </button>
      {state?.ok && <span className="text-xs text-success">{state.ok}</span>}
      {state?.error && <span className="text-xs text-danger">{state.error}</span>}
    </form>
  );
}
