import { requirePage } from "@/lib/auth/session";
import { can, type Role } from "@/lib/auth/permissions";
import { db } from "@/lib/prisma";
import { inventory } from "@/lib/seo/inventory";
import { experimentTypes, type ExperimentResults } from "@/lib/services/growth/experiments";
import { ActionForm, Submit } from "@/components/admin/forms";
import { Badge, PageTitle, Panel, fieldCls, labelCls } from "@/components/admin/ui";
import { GrowthTabs, OutcomeBox, fmt } from "../parts";
import { createExperiment, evaluateExp, rollbackExp } from "../actions";

export default async function Experiments() {
  const user = await requirePage("growth.view");
  const canManage = can(user.role as Role, "growth.manage");
  const [exps, pages] = await Promise.all([db().experiment.findMany({ orderBy: { createdAt: "desc" }, take: 50 }), inventory()]);
  return (
    <>
      <PageTitle title="Experiments" description="Test titles, descriptions, headings, structure, internal links and CTA placement. Each test stores the original, the variant and the evaluation window, and is compared with the rest of the site — a before/after change alone is never reported as proof." />
      <GrowthTabs current="/admin/seo/growth/experiments" />
      {canManage && (
        <Panel title="Start an experiment" description="Title, description and internal-link tests are applied automatically and can be rolled back. Heading, structure and CTA tests are recorded, and you make the change yourself. One experiment per page at a time.">
          <ActionForm action={createExperiment} className="grid gap-3 md:grid-cols-2" resetOnSuccess>
            <div><label className={labelCls} htmlFor="name">Name</label><input id="name" name="name" className={fieldCls} placeholder="Shorter title on Python course" /></div>
            <div><label className={labelCls} htmlFor="type">Type</label><select id="type" name="type" className={fieldCls}>{Object.entries(experimentTypes).map(([k, v]) => <option key={k} value={k}>{v.label}{v.auto ? "" : " (manual change)"}</option>)}</select></div>
            <div><label className={labelCls} htmlFor="path">Page</label><select id="path" name="path" className={fieldCls}>{pages.map((p) => <option key={p.path} value={p.path}>{p.path}</option>)}</select></div>
            <div><label className={labelCls} htmlFor="evalDays">Evaluation period (days, 14–90)</label><input id="evalDays" name="evalDays" type="number" min={14} max={90} defaultValue={28} className={fieldCls} /></div>
            <div className="md:col-span-2"><label className={labelCls} htmlFor="variant">Variant (new title / description / heading text / description of the change)</label><textarea id="variant" name="variant" rows={2} className={`${fieldCls} h-auto py-2`} /></div>
            <div><label className={labelCls} htmlFor="linkTo">Internal link: target path (link tests only)</label><input id="linkTo" name="linkTo" className={fieldCls} placeholder="/courses/python-programming" /></div>
            <div><label className={labelCls} htmlFor="anchor">Internal link: anchor text on the page</label><input id="anchor" name="anchor" className={fieldCls} /></div>
            <div><label className={labelCls} htmlFor="original">Original (manual types only)</label><input id="original" name="original" className={fieldCls} /></div>
            <div><label className={labelCls} htmlFor="hypothesis">Hypothesis</label><input id="hypothesis" name="hypothesis" className={fieldCls} /></div>
            <div className="md:col-span-2"><Submit>Start experiment</Submit></div>
          </ActionForm>
        </Panel>
      )}
      <div className="mt-4 space-y-4">
        {exps.map((e) => {
          const r = e.results as ExperimentResults | null;
          return (
            <Panel key={e.id} title={e.name} description={`${experimentTypes[e.type as keyof typeof experimentTypes]?.label ?? e.type} · ${e.path}`} action={<Badge tone={e.status === "RUNNING" ? "warn" : e.status === "COMPLETED" ? "ok" : "muted"}>{e.status}</Badge>}>
              <div className="grid gap-3 text-sm md:grid-cols-2">
                <div><p className="text-xs font-medium text-muted uppercase">Original</p><p className="mt-1 break-words">{e.original}</p></div>
                <div><p className="text-xs font-medium text-muted uppercase">Variant</p><p className="mt-1 break-words">{e.variant}</p></div>
              </div>
              <p className="mt-3 text-xs text-muted">Started {e.startedAt?.toISOString().slice(0, 10) ?? "—"} · evaluation period {e.evalDays} days (+3-day Search Console lag){e.endedAt ? ` · ended ${e.endedAt.toISOString().slice(0, 10)}` : ""}{e.hypothesis ? ` · Hypothesis: ${e.hypothesis}` : ""}</p>
              {r && <><OutcomeBox o={r.primary as never} />{r.early && <p className="mt-2 text-xs text-[#9a6200]">Evaluated before the window closed — provisional.</p>}{r.secondary.length > 0 && <p className="mt-2 text-xs text-muted">Also measured: {r.secondary.map((s) => `${s.metric} ${s.verdict.toLowerCase().replace("_", " ")} (${fmt(s.before, 2)} → ${fmt(s.after, 2)})`).join(" · ")}</p>}</>}
              {canManage && (
                <div className="mt-4 flex gap-2">
                  {e.status === "RUNNING" && <ActionForm action={evaluateExp}><input type="hidden" name="id" value={e.id} /><Submit variant="secondary">Evaluate now (provisional)</Submit></ActionForm>}
                  {e.status !== "ROLLED_BACK" && <ActionForm action={rollbackExp}><input type="hidden" name="id" value={e.id} /><Submit variant="danger">Roll back</Submit></ActionForm>}
                </div>
              )}
            </Panel>
          );
        })}
        {!exps.length && <Panel><p className="text-sm text-muted">No experiments yet. Approved “CTR fix” actions start one automatically.</p></Panel>}
      </div>
    </>
  );
}
