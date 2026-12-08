import { requirePage } from "@/lib/auth/session";
import { site } from "@/lib/site";
import { latestRuns, pageSpeedKeyConfigured, type FieldMetrics, type LabMetrics } from "@/lib/seo/pagespeed";
import { ActionForm, Submit } from "@/components/admin/forms";
import { Badge, NotConnected, PageTitle, Panel, Table, fieldCls, labelCls, td, th } from "@/components/admin/ui";
import { measure } from "./actions";

export const metadata = { title: "Core Web Vitals" };
const when = (d: Date) => `${d.toISOString().slice(0, 16).replace("T", " ")} UTC`;
const ms = (v?: number | null) => (v == null ? "—" : v >= 1000 ? `${(v / 1000).toFixed(1)} s` : `${Math.round(v)} ms`);
const cat = (c?: string | null) => (c === "FAST" ? "ok" : c === "SLOW" ? "bad" : c ? "warn" : "muted") as "ok" | "bad" | "warn" | "muted";

export default async function PerformancePage() {
  await requirePage("seo.audit");
  const runs = await latestRuns();
  return (
    <>
      <PageTitle title="Core Web Vitals" description="PageSpeed Insights results. LAB data is one simulated Lighthouse test; FIELD data is what real Chrome users experienced over the last 28 days. They answer different questions and are never combined." />
      <Panel title="Measure a page" className="mb-4" description={`Runs from Google's servers, so only public pages of ${site.url} can be measured.${pageSpeedKeyConfigured() ? "" : " No PAGESPEED_API_KEY is set: Google's small keyless quota applies."}`}>
        <ActionForm action={measure} className="flex flex-wrap items-end gap-2">
          <div><label className={labelCls} htmlFor="url">URL</label><input id="url" name="url" defaultValue={`${site.url}/`} className={`${fieldCls} w-96`} /></div>
          <div><label className={labelCls} htmlFor="strategy">Device</label><select id="strategy" name="strategy" className={fieldCls}><option value="mobile">Mobile</option><option value="desktop">Desktop</option></select></div>
          <Submit pendingText="Measuring… (up to a minute)">Run PageSpeed</Submit>
        </ActionForm>
      </Panel>
      {!runs.length ? <NotConnected what="Core Web Vitals" hint="No measurement has run yet. Measure a page above, or enable the weekly “Measure Core Web Vitals” automation." /> : (
        <Panel title="Latest result per page">
          <Table><thead><tr><th className={th}>Page</th><th className={th}>Lab (Lighthouse)</th><th className={th}>Field (real users, 28 days)</th><th className={th}>Measured</th></tr></thead>
            <tbody className="divide-y divide-line">{runs.map((r) => {
              const lab = r.lab as LabMetrics | null, field = r.field as FieldMetrics | null;
              return (
                <tr key={r.id} data-psi={`${r.url}|${r.strategy}`}>
                  <td className={`${td} break-all`}>{r.url}<span className="block text-xs text-muted">{r.strategy}</span></td>
                  <td className={td}>{r.error ? <Badge tone="bad">Failed</Badge> : <>Score {r.score ?? "—"}/100<span className="block text-xs text-muted">LCP {ms(lab?.lcpMs)} · FCP {ms(lab?.fcpMs)} · CLS {lab?.cls == null ? "—" : lab.cls.toFixed(3)} · TBT {ms(lab?.tbtMs)} · server {ms(lab?.ttfbMs)}</span></>}{r.error && <span className="mt-1 block text-xs text-danger">{r.error}</span>}</td>
                  <td className={td}>{r.error ? "—" : field ? (
                    <>
                      <Badge tone="muted">{r.fieldScope === "URL" ? "This URL" : "Whole site (not enough traffic for this URL)"}</Badge>
                      <span className="mt-1 block text-xs text-muted">
                        {([["LCP", field.lcpMs, ms], ["INP", field.inpMs, ms], ["CLS", field.cls, (v?: number | null) => (v == null ? "—" : v.toFixed(2))], ["FCP", field.fcpMs, ms], ["TTFB", field.ttfbMs, ms]] as const).filter(([, m]) => m).map(([n, m, f]) => (
                          <span key={n} className="mr-3 inline-block">{n} {f(m!.value)} <Badge tone={cat(m!.category)}>{(m!.category ?? "n/a").toLowerCase()}</Badge></span>))}
                      </span>
                    </>
                  ) : <span className="text-xs text-muted">No field data: Google does not have enough real-user visits for this page.</span>}</td>
                  <td className={td}>{when(r.fetchedAt)}</td>
                </tr>);
            })}</tbody></Table>
          <p className="mt-3 text-xs text-muted">Core Web Vitals thresholds are Google&apos;s (“fast / average / slow” labels come from Google, not from this panel). Lab scores vary between runs; compare trends, not single numbers. INP is available as field data only.</p>
        </Panel>
      )}
    </>
  );
}
