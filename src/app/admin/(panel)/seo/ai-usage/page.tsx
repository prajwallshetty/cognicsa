import { requirePage } from "@/lib/auth/session";
import { can, type Role } from "@/lib/auth/permissions";
import { db } from "@/lib/prisma";
import { quotaOverview } from "@/lib/integrations/ai/quota";
import { lastDiagnoses } from "@/lib/integrations/ai/diagnostics";
import { credentialStatus, liveModelsFor } from "@/lib/credentials";
import { pickModel, tasks, type AiProvider } from "@/lib/integrations/ai/tasks";
import { ActionForm, Submit } from "@/components/admin/forms";
import { Badge, PageTitle, Panel, Table, fieldCls, labelCls, td, th } from "@/components/admin/ui";
import { resumeProvider, runDiagnosis, saveBudgetAction } from "./actions";

export const metadata = { title: "AI provider usage" };
const when = (d: Date | string | null | undefined) => (d ? `${new Date(d).toISOString().slice(0, 16).replace("T", " ")} UTC` : "—");
const label = { groq: "Groq", gemini: "Gemini", tavily: "Tavily" } as const;
const role = { groq: "Fast, high-volume work: classification, clustering, outlines, metadata, link anchors, bulk processing", gemini: "Reasoning and long-form: keyword strategy, content gaps, briefs, articles, competitor and quality analysis, reports", tavily: "Web research and source discovery. Not a keyword-volume source." } as const;

function Meter({ used, cap, unit }: { used: number; cap: number | null; unit: string }) {
  if (cap == null) return <span>{Math.round(used)} {unit} <span className="text-subtle">(no internal limit)</span></span>;
  const pct = Math.min(100, Math.round((used / Math.max(1, cap)) * 100));
  return <span className="inline-flex items-center gap-2"><span className="h-1.5 w-24 overflow-hidden rounded-full bg-line"><span className={`block h-full ${pct >= 90 ? "bg-danger" : pct >= 70 ? "bg-warn" : "bg-royal"}`} style={{ width: `${pct}%` }} /></span>{Math.round(used)} / {cap} {unit}</span>;
}

export default async function AiUsagePage() {
  const user = await requirePage("seo.view");
  const manage = can(user.role as Role, "settings.credentials");
  const [rows, creds, diag, recent, cache] = await Promise.all([
    quotaOverview(), credentialStatus(), lastDiagnoses(),
    db().aiUsage.findMany({ orderBy: { createdAt: "desc" }, take: 30 }),
    db().aiCache.aggregate({ _count: true, _sum: { hits: true } }),
  ]);
  const models: Record<string, { light: string | null; heavy: string | null }> = {};
  for (const p of ["groq", "gemini"] as const) { const live = await liveModelsFor(p); models[p] = { light: pickModel(p as AiProvider, "light", live), heavy: pickModel(p as AiProvider, "heavy", live) }; }
  const routes = Object.entries(tasks);
  return (
    <>
      <PageTitle title="AI provider usage" description="Requests, tokens and Tavily credits come from this app's own record of real calls. Remaining quota and reset times are shown only when the provider itself reported them. Budgets here are conservative INTERNAL limits, not the providers' advertised limits (which can change)." />
      <div className="grid gap-4 lg:grid-cols-3">
        {rows.map((q) => {
          const c = creds.find((x) => x.provider === q.provider);
          const d = diag[q.provider];
          const paused = q.state?.blockedUntil && q.state.blockedUntil > new Date();
          const lim = q.state?.limits;
          return (
            <Panel key={q.provider} title={label[q.provider]} description={role[q.provider]}>
              <div data-provider={q.provider} className="space-y-2 text-sm">
                <p className="flex flex-wrap items-center gap-2">
                  {c?.connected ? <Badge tone="ok">Key present{c.source === "environment" ? " (environment)" : ""}</Badge> : <Badge tone="warn">Not connected</Badge>}
                  {d ? <Badge tone={d.ok ? "ok" : "bad"}>{d.ok ? "Live test passed" : "Live test failed"} {when(d.at)}</Badge> : <Badge tone="muted">Not live-tested</Badge>}
                  {paused && <Badge tone="warn">Paused until {when(q.state!.blockedUntil)}</Badge>}
                </p>
                {paused && <p className="text-xs text-danger">{q.state!.blockReason}</p>}
                {q.provider !== "tavily" && <p className="text-xs text-muted">Models (from the provider&apos;s live list): light tasks → {models[q.provider].light ?? "none confirmed (run the live test)"}; heavy tasks → {models[q.provider].heavy ?? "none confirmed"}. Free-tier eligibility depends on your {label[q.provider]} account; Pro-tier models are never selected automatically.</p>}
                {q.provider !== "tavily" ? (
                  <>
                    <p>Today: <Meter used={q.usage.dayRequests} cap={q.budget.dailyRequests} unit="requests" /></p>
                    <p>Today: <Meter used={q.usage.dayTokens} cap={q.budget.dailyTokens} unit="tokens" /></p>
                    <p>Month: <Meter used={q.usage.monthRequests} cap={q.budget.monthlyRequests} unit="requests" /></p>
                    <p>Month: <Meter used={q.usage.monthTokens} cap={q.budget.monthlyTokens} unit="tokens" /></p>
                  </>
                ) : (
                  <>
                    <p>Today: <Meter used={q.usage.dayCredits} cap={q.budget.dailyCredits} unit="credits" /></p>
                    <p>Month: <Meter used={q.usage.monthCredits} cap={q.budget.monthlyCredits} unit="credits" /></p>
                    <p className="text-xs text-muted">Credits use the figure Tavily reports per call; when a response does not report it, the published rate (basic 1, advanced 2) is counted.</p>
                  </>
                )}
                {lim && (lim.remainingRequests != null || lim.remainingTokens != null || lim.credits) ? (
                  <p className="rounded-[8px] bg-surface-2 p-2 text-xs"><strong>Reported by the provider</strong> ({lim.source}, {when(lim.capturedAt)}):{" "}
                    {lim.remainingRequests != null && <>requests remaining {lim.remainingRequests}{lim.limitRequests != null ? ` of ${lim.limitRequests}` : ""}{lim.resetRequests ? `, resets in ${lim.resetRequests}` : ""}. </>}
                    {lim.remainingTokens != null && <>tokens remaining {lim.remainingTokens}{lim.limitTokens != null ? ` of ${lim.limitTokens}` : ""}{lim.resetTokens ? `, resets in ${lim.resetTokens}` : ""}. </>}
                    {lim.credits && <>{lim.credits.used ?? "?"} of {lim.credits.limit ?? "?"} credits used{lim.credits.plan ? ` (${lim.credits.plan})` : ""}.</>}</p>
                ) : <p className="text-xs text-muted">{q.provider === "gemini" ? "Gemini does not expose remaining quota; only this app's own counts are shown." : "No remaining-quota figure from the provider yet."}</p>}
                <p className="text-xs text-muted">This month: {q.counts.ok} ok · {q.counts.error} errors · {q.counts.rateLimited} rate-limited · {q.counts.cached} served from cache.</p>
                {q.state?.lastError && <p className="text-xs text-danger">Last error {when(q.state.lastErrorAt)}: {q.state.lastError}</p>}
                {d && <details className="text-xs"><summary className="cursor-pointer text-royal">Last live test details</summary><ul className="mt-1 space-y-1">{d.steps.map((s) => <li key={s.name}>{s.ok ? "✓" : "✗"} <strong>{s.name}</strong>: {s.detail}</li>)}</ul></details>}
                {manage && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <ActionForm action={runDiagnosis}><input type="hidden" name="provider" value={q.provider} /><Submit variant="secondary" pendingText="Testing…">Run live test</Submit></ActionForm>
                    {q.provider === "tavily" && <ActionForm action={runDiagnosis}><input type="hidden" name="provider" value="tavily" /><input type="hidden" name="spend" value="1" /><Submit variant="secondary" pendingText="Searching…">Test with a real search (1 credit)</Submit></ActionForm>}
                    {paused && <ActionForm action={resumeProvider}><input type="hidden" name="provider" value={q.provider} /><Submit variant="secondary">Clear pause</Submit></ActionForm>}
                  </div>
                )}
              </div>
            </Panel>
          );
        })}
      </div>

      <Panel title="Usage by SEO module (this month)" className="mt-4">
        <Table><thead><tr><th className={th}>Module</th><th className={th}>Provider</th><th className={th}>Requests</th><th className={th}>Tokens</th></tr></thead>
          <tbody className="divide-y divide-line">{rows.flatMap((q) => q.byModule.map((m) => <tr key={`${q.provider}${m.module}`}><td className={td}>{m.module}</td><td className={td}>{label[q.provider]}</td><td className={td}>{m.requests}</td><td className={td}>{q.provider === "tavily" ? "—" : m.tokens}</td></tr>))}</tbody></Table>
        {!rows.some((q) => q.byModule.length) && <p className="text-sm text-muted">No provider calls recorded this month.</p>}
        <p className="mt-2 text-xs text-muted">Response cache: {cache._count} entries, reused {cache._sum.hits ?? 0} time(s) — each reuse is a provider call (and its quota) saved.</p>
      </Panel>

      {manage && (
        <Panel title="Internal budgets" description="Leave a field blank for no internal limit. Lower-priority work stops earlier (critical 100%, high 90%, normal 80%, low 60% of a budget), which reserves capacity for important tasks. The server-wide SEO_DAILY_TOKEN_LIMIT still applies on top." className="mt-4">
          <div className="space-y-3">{rows.map((q) => (
            <ActionForm key={q.provider} action={saveBudgetAction} className="flex flex-wrap items-end gap-2" >
              <input type="hidden" name="provider" value={q.provider} /><strong className="w-16 pb-2 text-sm">{label[q.provider]}</strong>
              {(q.provider === "tavily" ? ([["dailyCredits", "Credits / day"], ["monthlyCredits", "Credits / month"]] as const) : ([["dailyRequests", "Requests / day"], ["monthlyRequests", "Requests / month"], ["dailyTokens", "Tokens / day"], ["monthlyTokens", "Tokens / month"]] as const)).map(([n, l]) => (
                <div key={n}><label className={labelCls} htmlFor={`${q.provider}-${n}`}>{l}</label><input id={`${q.provider}-${n}`} name={n} defaultValue={q.budget[n] ?? ""} inputMode="numeric" className={`${fieldCls} w-32`} /></div>))}
              <Submit variant="secondary">Save</Submit>
            </ActionForm>))}</div>
        </Panel>
      )}

      <Panel title="Task routing" description="Each task goes to the cheapest suitable provider first; if it is not connected, paused or over budget, the next one is used. A task that cannot run anywhere is queued and resumes when capacity returns." className="mt-4">
        <details><summary className="cursor-pointer text-sm text-royal">Show {routes.length} task types</summary>
          <Table className="mt-2"><thead><tr><th className={th}>Task</th><th className={th}>Module</th><th className={th}>Order</th><th className={th}>Cached for</th></tr></thead>
            <tbody className="divide-y divide-line">{routes.map(([k, v]) => <tr key={k}><td className={td}>{k}</td><td className={td}>{v.module}</td><td className={td}>{v.prefer.map((p) => label[p]).join(" → ")}</td><td className={td}>{v.ttlHours ? `${v.ttlHours >= 24 ? `${Math.round(v.ttlHours / 24)} d` : `${v.ttlHours} h`}` : "not cached"}</td></tr>)}</tbody></Table></details>
      </Panel>

      <Panel title="Recent provider calls" className="mt-4">
        <Table><thead><tr><th className={th}>Time</th><th className={th}>Provider</th><th className={th}>Task</th><th className={th}>Result</th><th className={th}>Tokens</th><th className={th}>Detail</th></tr></thead>
          <tbody className="divide-y divide-line">{recent.map((r) => <tr key={r.id}><td className={td}>{when(r.createdAt)}</td><td className={td}>{r.provider}<span className="block text-xs text-muted">{r.model}</span></td><td className={td}>{r.taskType ?? r.purpose}<span className="block text-xs text-muted">{r.module}</span></td>
            <td className={td}><Badge tone={r.status === "OK" ? "ok" : r.status === "CACHED" ? "info" : r.status === "RATE_LIMITED" ? "warn" : "bad"}>{r.status.toLowerCase().replace("_", " ")}</Badge>{r.fallbackFrom && <span className="block text-xs text-muted">fallback after {r.fallbackFrom}</span>}</td>
            <td className={td}>{r.inputTokens + r.outputTokens || "—"}{r.credits != null && <span className="block text-xs text-muted">{r.credits} credits</span>}</td><td className={`${td} text-xs text-muted`}>{r.error ?? (r.latencyMs ? `${r.latencyMs} ms` : "")}</td></tr>)}</tbody></Table>
        {!recent.length && <p className="text-sm text-muted">No calls recorded yet.</p>}
      </Panel>
    </>
  );
}
