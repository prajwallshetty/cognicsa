import { requirePage } from "@/lib/auth/session";
import { can, type Role } from "@/lib/auth/permissions";
import { AUTO_ELIGIBLE, NEVER_AUTO, getAutonomy, modeLabels, type Mode } from "@/lib/services/growth/settings";
import { ActionForm, Submit } from "@/components/admin/forms";
import { Badge, PageTitle, Panel, fieldCls, labelCls } from "@/components/admin/ui";
import { GrowthTabs } from "../parts";
import { saveAutonomySettings } from "../actions";
import { ServerLimits } from "@/components/admin/server-limits";

const modeText: Record<Mode, string> = {
  1: "The Brain monitors data and writes recommendations. It generates nothing and changes nothing.",
  2: "The Brain also prepares drafts (new titles, article refreshes, topics). A person approves and executes every change. Recommended.",
  3: "As Mode 2, plus the kinds you tick below may execute without a click, within the daily cap. Everything else still needs approval.",
};

export default async function GrowthSettings() {
  const user = await requirePage("growth.view");
  const canEdit = can(user.role as Role, "settings.automation");
  const a = await getAutonomy();
  return (
    <>
      <PageTitle title="Autonomy & limits" description="Decide how much the SEO Brain may do on its own. Schedules are on the Automation page; AI spend limits are on the AI control centre." />
      <ServerLimits topics={["mode", "scheduler"]} />
      <GrowthTabs current="/admin/seo/growth/settings" />
      <Panel title="Autonomy level">
        <ActionForm action={saveAutonomySettings} className="space-y-5">
          <fieldset disabled={!canEdit} className="space-y-3">
            <legend className="sr-only">Mode</legend>
            {([1, 2, 3] as Mode[]).map((m) => (
              <label key={m} className="flex cursor-pointer items-start gap-3 rounded-[10px] border border-line p-3 has-[:checked]:border-royal has-[:checked]:bg-royal-soft">
                <input type="radio" name="mode" value={m} defaultChecked={a.mode === m} className="mt-1" />
                <span><strong className="text-sm">Mode {m} — {modeLabels[m]}</strong><span className="mt-0.5 block text-sm text-muted">{modeText[m]}</span></span>
              </label>
            ))}
          </fieldset>
          <fieldset disabled={!canEdit} className="rounded-[10px] border border-line p-4">
            <legend className="px-1 text-sm font-semibold">Mode 3: kinds allowed to run without approval</legend>
            {AUTO_ELIGIBLE.map((k) => (
              <label key={k.kind} className="mt-2 flex items-start gap-3 text-sm"><input type="checkbox" name={`auto_${k.kind}`} defaultChecked={a.autoKinds.includes(k.kind)} className="mt-1" /><span>{k.label}<span className="block text-xs text-muted">{k.risk}</span></span></label>
            ))}
            <p className="mt-4 text-xs text-muted">Always human-only, in every mode (cannot be changed): publishing, URL changes, redirects, canonical changes, noindex changes, rewriting a live article, cannibalisation fixes and technical fixes.</p>
            <p className="mt-2 flex flex-wrap gap-1">{[...NEVER_AUTO].map((k) => <Badge key={k} tone="muted">{k.replaceAll("_", " ")}</Badge>)}</p>
          </fieldset>
          <fieldset disabled={!canEdit} className="grid gap-3 sm:grid-cols-4">
            <div><label className={labelCls} htmlFor="newActionsPerRun">New recommendations per run</label><input id="newActionsPerRun" name="newActionsPerRun" type="number" min={1} max={40} defaultValue={a.newActionsPerRun} className={fieldCls} /></div>
            <div><label className={labelCls} htmlFor="maxLlmPerRun">AI calls per daily run</label><input id="maxLlmPerRun" name="maxLlmPerRun" type="number" min={0} max={40} defaultValue={a.maxLlmPerRun} className={fieldCls} /></div>
            <div><label className={labelCls} htmlFor="maxAutoPerDay">Automatic executions per day</label><input id="maxAutoPerDay" name="maxAutoPerDay" type="number" min={0} max={20} defaultValue={a.maxAutoPerDay} className={fieldCls} /></div>
            <div><label className={labelCls} htmlFor="measureDays">Measurement window (days)</label><input id="measureDays" name="measureDays" type="number" min={14} max={90} defaultValue={a.measureDays} className={fieldCls} /></div>
          </fieldset>
          {canEdit ? <Submit>Save autonomy settings</Submit> : <p className="text-sm text-muted">Only a super administrator can change these settings.</p>}
        </ActionForm>
      </Panel>
    </>
  );
}
