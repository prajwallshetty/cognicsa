import { requirePage } from "@/lib/auth/session";
import { db } from "@/lib/prisma";
import { credentialStatus } from "@/lib/credentials";
import { googleMeta, hasSitemapWriteScope, sitemapSnapshot } from "@/lib/integrations/google/google";
import { site } from "@/lib/site";
import { ActionForm, Submit } from "@/components/admin/forms";
import { Badge, NotConnected, PageTitle, Panel, Table, fieldCls, labelCls, td, th } from "@/components/admin/ui";
import { inspect, refreshSitemapList, submitSitemapAction } from "./actions";

export const metadata = { title: "Search Console tools" };
const when = (d?: Date | string | null) => (d ? `${new Date(d).toISOString().slice(0, 16).replace("T", " ")} UTC` : "—");
const verdictTone = (v: string | null) => (v === "PASS" ? "ok" : v === "FAIL" ? "bad" : v ? "warn" : "muted") as "ok" | "bad" | "warn" | "muted";

export default async function SearchConsolePage() {
  await requirePage("seo.audit");
  const [creds, meta, gsc] = await Promise.all([credentialStatus(), googleMeta(), db().integration.findUnique({ where: { key: "gsc" } })]);
  const connected = Boolean(creds.find((c) => c.provider === "google")?.connected);
  const ready = connected && Boolean(meta.gscSite);
  const [snap, history] = ready ? await Promise.all([sitemapSnapshot(), db().urlInspection.findMany({ orderBy: { inspectedAt: "desc" }, take: 25 })]) : [null, []];
  const latest = history[0];
  const canSubmit = hasSitemapWriteScope(meta);
  return (
    <>
      <PageTitle title="Search Console tools" description="URL Inspection and sitemap management, using the Google account connected under Settings → Integrations. Everything here is a live answer from Google with its time; nothing is estimated." />
      <Panel title="Connection" className="mb-4">
        {!connected ? <NotConnected what="Google Search Console" hint="Connect Google under Settings → Integrations first." /> : (
          <dl className="grid gap-3 text-sm sm:grid-cols-4">
            <div><dt className="text-xs text-muted">Google account</dt><dd>{meta.email ?? "—"}</dd></div>
            <div><dt className="text-xs text-muted">Property</dt><dd className="break-all">{meta.gscSite ?? <Badge tone="warn">Not selected</Badge>}</dd></div>
            <div><dt className="text-xs text-muted">Last data sync</dt><dd>{gsc?.lastError ? <Badge tone="bad">Error</Badge> : null} {when(gsc?.lastSyncAt)}</dd>{gsc?.lastError && <dd className="mt-1 text-xs text-danger">{gsc.lastError}</dd>}</div>
            <div><dt className="text-xs text-muted">Permissions</dt><dd>Read data <Badge tone="ok">granted</Badge> · Submit sitemaps {canSubmit ? <Badge tone="ok">granted</Badge> : <Badge tone="warn">not granted — reconnect Google</Badge>}</dd></div>
          </dl>
        )}
      </Panel>

      {ready && (
        <>
          <Panel title="Sitemaps" description="Status as reported by Google, with the time it was read. A successful submission is shown only when Google's own record confirms it." className="mb-4">
            <div className="mb-3 flex flex-wrap items-end gap-3">
              <ActionForm action={submitSitemapAction} className="flex flex-wrap items-end gap-2">
                <div><label className={labelCls} htmlFor="sitemap">Sitemap URL</label><input id="sitemap" name="sitemap" defaultValue={`${site.url}/sitemap.xml`} className={`${fieldCls} w-80`} /></div>
                <Submit pendingText="Submitting…">Submit / resubmit</Submit>
              </ActionForm>
              <ActionForm action={refreshSitemapList}><Submit variant="secondary" pendingText="Reading…">Refresh from Google</Submit></ActionForm>
            </div>
            {!snap ? <p className="text-sm text-muted" data-empty="sitemaps">Google has not been asked for the sitemap list yet. Use “Refresh from Google”.</p> : (
              <>
                <p className="mb-2 text-xs text-muted">Read from Google {when(snap.fetchedAt)} for {snap.site}.</p>
                {snap.items.length ? (
                  <Table><thead><tr><th className={th}>Sitemap</th><th className={th}>Last submitted</th><th className={th}>Last read by Google</th><th className={th}>Status</th><th className={th}>URLs (submitted / indexed)</th></tr></thead>
                    <tbody className="divide-y divide-line">{snap.items.map((s) => (
                      <tr key={s.path} data-sitemap={s.path}>
                        <td className={`${td} break-all`}>{s.path}</td><td className={td}>{when(s.lastSubmitted)}</td><td className={td}>{when(s.lastDownloaded)}</td>
                        <td className={td}>{s.isPending ? <Badge tone="warn">Pending</Badge> : s.errors ? <Badge tone="bad">{s.errors} error(s)</Badge> : s.warnings ? <Badge tone="warn">{s.warnings} warning(s)</Badge> : <Badge tone="ok">No errors reported</Badge>}</td>
                        <td className={td}>{s.contents.length ? s.contents.map((c) => `${c.type}: ${c.submitted ?? "?"} / ${c.indexed ?? "not reported"}`).join(", ") : "not reported"}</td>
                      </tr>))}</tbody></Table>
                ) : <p className="text-sm text-muted">Google lists no sitemaps for this property. Submit {site.url}/sitemap.xml above.</p>}
              </>
            )}
          </Panel>

          <Panel title="URL Inspection" description="Asks Google how it sees one URL. This is a read: it does not request crawling or indexing (the API has no such method; use Search Console for that)." className="mb-4">
            <ActionForm action={inspect} className="flex flex-wrap items-end gap-2">
              <div><label className={labelCls} htmlFor="url">URL</label><input id="url" name="url" placeholder={`${site.url}/`} className={`${fieldCls} w-96`} /></div>
              <Submit pendingText="Asking Google…">Inspect</Submit>
            </ActionForm>
            {latest && (
              <div className="mt-4 rounded-[10px] border border-line p-3 text-sm" data-latest-inspection>
                <p className="break-all font-medium">{latest.url}</p>
                <dl className="mt-2 grid gap-2 sm:grid-cols-3">
                  <div><dt className="text-xs text-muted">Verdict</dt><dd><Badge tone={verdictTone(latest.verdict)}>{latest.verdict ?? "not reported"}</Badge></dd></div>
                  <div><dt className="text-xs text-muted">Coverage</dt><dd>{latest.coverageState ?? "not reported"}</dd></div>
                  <div><dt className="text-xs text-muted">Last crawl</dt><dd>{latest.lastCrawlTime ? when(latest.lastCrawlTime) : "not reported (never crawled, or unavailable)"}</dd></div>
                  <div><dt className="text-xs text-muted">Indexing allowed</dt><dd>{latest.indexingState ?? "not reported"}</dd></div>
                  <div><dt className="text-xs text-muted">robots.txt</dt><dd>{latest.robotsTxtState ?? "not reported"}</dd></div>
                  <div><dt className="text-xs text-muted">Page fetch</dt><dd>{latest.pageFetchState ?? "not reported"}</dd></div>
                  <div><dt className="text-xs text-muted">Canonical declared by the page</dt><dd className="break-all">{latest.userCanonical ?? "none reported"}</dd></div>
                  <div><dt className="text-xs text-muted">Canonical chosen by Google</dt><dd className="break-all">{latest.googleCanonical ?? "none reported"}{latest.googleCanonical && latest.userCanonical && latest.googleCanonical !== latest.userCanonical && <Badge tone="warn">differs</Badge>}</dd></div>
                  <div><dt className="text-xs text-muted">Crawled as · mobile usability</dt><dd>{latest.crawledAs ?? "—"} · {latest.mobileVerdict ?? "not reported"}</dd></div>
                </dl>
                <p className="mt-2 text-xs text-muted">Inspected {when(latest.inspectedAt)}. “Indexed” information can lag behind Google&apos;s live state.</p>
              </div>
            )}
            <h3 className="mt-5 mb-2 text-sm font-semibold">History</h3>
            {history.length ? (
              <Table><thead><tr><th className={th}>When</th><th className={th}>URL</th><th className={th}>Verdict</th><th className={th}>Coverage</th><th className={th}>Last crawl</th></tr></thead>
                <tbody className="divide-y divide-line">{history.map((h) => <tr key={h.id}><td className={td}>{when(h.inspectedAt)}</td><td className={`${td} break-all`}>{h.url}</td><td className={td}><Badge tone={verdictTone(h.verdict)}>{h.verdict ?? "—"}</Badge></td><td className={td}>{h.coverageState ?? "—"}</td><td className={td}>{when(h.lastCrawlTime)}</td></tr>)}</tbody></Table>
            ) : <p className="text-sm text-muted" data-empty="inspections">No URL has been inspected yet.</p>}
          </Panel>
        </>
      )}
    </>
  );
}
