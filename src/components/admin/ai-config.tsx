import { credentialStatus } from "@/lib/credentials";
import { getAiSettings, usageThisMonth } from "@/lib/integrations/ai/run";
import { db } from "@/lib/prisma";
import { ActionForm, Submit } from "@/components/admin/forms";
import { Badge, Panel, Stat, Table, fieldCls, labelCls, td, th } from "@/components/admin/ui";
import { llmProviderLabels, llmProviders } from "@/lib/integrations/ai/providers";
import { removeKey, saveKey, saveSettings, testKey } from "@/app/admin/(panel)/seo/ai/actions";
import { ServerLimits } from "@/components/admin/server-limits";

const providerOptions = llmProviders.map((p) => <option key={p} value={p}>{llmProviderLabels[p]}</option>);

const roles = [["research", "Keyword research & SEO analysis"], ["writing", "Content generation & page optimisation"], ["audit", "Content review (quality audit)"]] as const;

const since = (days: number) => new Date(Date.now() - days * 86_400_000);

/** LLM, keyword and research provider keys + model routing. Server component; callers must already have checked `settings.credentials`. */
export async function AiConfig() {
  const [creds, s, usage, rows] = await Promise.all([credentialStatus(), getAiSettings(), usageThisMonth(), db().aiUsage.groupBy({ by: ["provider", "model", "purpose"], where: { createdAt: { gte: since(30) } }, _sum: { inputTokens: true, outputTokens: true, costUsd: true }, _count: true, orderBy: { _count: { provider: "desc" } } })]);
  const models = Object.fromEntries(creds.map((c) => [c.provider, c.models]));
  return (
    <>
      <ServerLimits topics={["ai"]} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Calls this month" value={usage.calls} />
        <Stat label="Tokens this month" value={usage.tokens.toLocaleString("en-IN")} sub={s.monthlyTokenLimit ? `Limit ${s.monthlyTokenLimit.toLocaleString("en-IN")}` : "No token limit set"} />
        <Stat label="Cost this month" value={`$${usage.cost.toFixed(2)}`} sub={`${s.monthlyLimitUsd ? `Limit $${s.monthlyLimitUsd}. ` : "No spend limit set. "}${usage.unpriced ? `${usage.unpriced} call(s) on models without a price are not counted.` : ""}`} />
      </div>

      <Panel title="Provider keys" className="mt-4">
        <div className="space-y-4">
          {creds.filter((c) => c.provider !== "google" && c.provider !== "google_client").map((c) => (
            <div key={c.provider} className="rounded-[var(--radius-md)] border border-line p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium">{c.label}</p>
                {!c.connected ? <Badge>Not connected</Badge> : c.lastTestOk === false ? <Badge tone="bad">Test failed</Badge> : c.lastTestOk ? <Badge tone="ok">Connected</Badge> : <Badge tone="warn">Untested</Badge>}
              </div>
              {c.connected && <p className="mt-1 text-xs text-muted">Key ending …{c.last4}{c.lastTestAt ? ` · tested ${c.lastTestAt.toISOString().slice(0, 16).replace("T", " ")} UTC` : ""}{c.lastError ? ` · ${c.lastError}` : ""}</p>}
              <div className="mt-3 flex flex-wrap items-end gap-3">
                <ActionForm action={saveKey} className="flex flex-wrap items-end gap-2">
                  <input type="hidden" name="provider" value={c.provider} />
                  <div><label className={labelCls} htmlFor={`k-${c.provider}`}>{c.provider === "dataforseo" ? "login:password" : "API key"}</label><input id={`k-${c.provider}`} name="key" type="password" autoComplete="off" placeholder={c.connected ? "Replace key…" : "Paste key"} className={`${fieldCls} w-64`} /></div>
                  <Submit>Save &amp; test</Submit>
                </ActionForm>
                {c.connected && <>
                  <ActionForm action={testKey}><input type="hidden" name="provider" value={c.provider} /><Submit variant="secondary" pendingText="Testing…">Test connection</Submit></ActionForm>
                  <ActionForm action={removeKey}><input type="hidden" name="provider" value={c.provider} /><Submit variant="danger">Remove</Submit></ActionForm>
                </>}
              </div>
            </div>
          ))}
        </div>
      </Panel>

      <Panel title="Models, limits and pricing" description="Choose which model handles each task. Model names come from your provider's list once a key is tested." className="mt-4">
        <ActionForm action={saveSettings} className="space-y-5">
          <div><label className={labelCls} htmlFor="dp">Default provider</label>
            <select id="dp" name="defaultProvider" defaultValue={s.defaultProvider ?? ""} className={`${fieldCls} max-w-xs`}><option value="">None</option>{providerOptions}</select></div>
          {roles.map(([r, label]) => (
            <fieldset key={r} className="grid gap-3 sm:grid-cols-4"><legend className="mb-1 text-sm font-medium">{label}</legend>
              <select aria-label={`${label} provider`} name={`${r}Provider`} defaultValue={s.roles[r]?.provider ?? ""} className={fieldCls}><option value="">Use default</option>{providerOptions}</select>
              <input aria-label={`${label} model`} name={`${r}Model`} list={`models-${r}`} defaultValue={s.roles[r]?.model ?? ""} placeholder="Model name" className={`${fieldCls} sm:col-span-2`} />
              <datalist id={`models-${r}`}>{Object.values(models).flat().map((m) => <option key={m} value={m} />)}</datalist>
              <input aria-label={`${label} max output tokens`} name={`${r}Tokens`} type="number" min={256} max={32000} defaultValue={s.maxTokens[r]} className={fieldCls} title="Max output tokens" />
            </fieldset>
          ))}
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className={labelCls} htmlFor="ml">Monthly spend limit (USD, blank = none)</label><input id="ml" name="monthlyLimitUsd" type="number" step="0.01" min="0" defaultValue={s.monthlyLimitUsd ?? ""} className={fieldCls} /></div>
            <div><label className={labelCls} htmlFor="mt">Monthly token limit (blank = none)</label><input id="mt" name="monthlyTokenLimit" type="number" min="0" defaultValue={s.monthlyTokenLimit ?? ""} className={fieldCls} /></div>
          </div>
          <div><label className={labelCls} htmlFor="pr">Model prices — one per line: <code>model input_price output_price</code> (USD per 1M tokens, from your provider&apos;s price list). Cost is only calculated for models listed here.</label>
            <textarea id="pr" name="prices" rows={4} defaultValue={Object.entries(s.prices).map(([m, p]) => `${m} ${p.in} ${p.out}`).join("\n")} className={`${fieldCls} h-auto py-2 font-mono text-xs`} /></div>
          <Submit>Save settings</Submit>
        </ActionForm>
      </Panel>

      <Panel title="Usage, last 30 days" className="mt-4">
        {rows.length ? (
          <Table><thead><tr><th className={th}>Provider / model</th><th className={th}>Task</th><th className={th}>Calls</th><th className={th}>Tokens in / out</th><th className={th}>Cost</th></tr></thead>
            <tbody className="divide-y divide-line">{rows.map((r, i) => <tr key={i}><td className={td}>{r.provider} · {r.model}</td><td className={td}>{r.purpose}</td><td className={td}>{r._count}</td><td className={td}>{(r._sum.inputTokens ?? 0).toLocaleString()} / {(r._sum.outputTokens ?? 0).toLocaleString()}</td><td className={td}>{r._sum.costUsd != null ? `$${r._sum.costUsd.toFixed(3)}` : "no price set"}</td></tr>)}</tbody></Table>
        ) : <p className="text-sm text-muted">No AI calls have been made yet.</p>}
      </Panel>
    </>
  );
}
