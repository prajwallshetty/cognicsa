import { requirePage } from "@/lib/auth/session";
import { site } from "@/lib/site";
import { visibilitySummary } from "@/lib/seo/visibility";
import { socialCampaignUrl } from "@/lib/seo/social-rules";
import { ActionForm, Submit } from "@/components/admin/forms";
import { Badge, NotConnected, PageTitle, Panel, Stat, Table, severityTone, td, th } from "@/components/admin/ui";
import { checkHosts, inspectImportant } from "./actions";

export const metadata = { title: "Visibility & brand" };
const n = (v: number) => v.toLocaleString("en-US");
const pct = (v: number | null) => (v === null ? "—" : `${(v * 100).toFixed(1)}%`);
const pos = (v: number | null) => (v === null ? "—" : v.toFixed(1));
const when = (d?: Date | string | null) => (d ? `${new Date(d).toISOString().slice(0, 16).replace("T", " ")} UTC` : "—");
const delta = (a: number, b: number) => (b ? `${a >= b ? "+" : ""}${(((a - b) / b) * 100).toFixed(0)}% vs previous period` : "no previous-period data");
const stateTone = { INDEXED: "ok", NOT_INDEXED: "bad", NOT_CHECKED: "muted" } as const;
const stateLabel = { INDEXED: "Indexed", NOT_INDEXED: "Not indexed", NOT_CHECKED: "Not checked" } as const;

export default async function VisibilityPage() {
  await requirePage("seo.audit");
  const v = await visibilitySummary(28);
  const { index, brand, social, services, host, organic } = v;
  const groups = [...new Set(index.rows.map((r) => r.groupLabel))];
  return (
    <>
      <PageTitle title="Visibility & brand" description="Google indexing status, brand search performance, service page coverage and social referrals. Every figure comes from Google (Search Console, GA4) or from this site's own records; where Google has not been asked or has no data, that is stated." />

      <section className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Summary">
        <Stat label="Indexed (per Google)" value={index.rows.length ? `${index.indexed} / ${index.total}` : "—"} sub={index.notChecked ? `${index.notChecked} not inspected yet` : "all URLs inspected"} />
        <Stat label="Not indexed" value={index.notIndexed} sub={index.notIndexed ? "see actions below" : "none reported"} />
        <Stat label="Indexing fixes outstanding" value={v.fixes.length} sub={host ? `host check ${when(host.checkedAt)}` : "host check never run"} />
        <Stat label="Organic CTR (28d)" value={organic.hasData ? pct(organic.ctr) : undefined} unavailable={organic.hasData ? undefined : "No Search Console data synced yet"} sub={organic.hasData ? `avg position ${pos(organic.position)}` : undefined} />
        <Stat label="Branded impressions" value={brand.hasData ? n(brand.branded.impressions) : undefined} unavailable={brand.hasData ? undefined : "No Search Console data synced yet"} sub={brand.hasData ? delta(brand.branded.impressions, brand.prevBranded.impressions) : undefined} />
        <Stat label="Branded clicks" value={brand.hasData ? n(brand.branded.clicks) : undefined} unavailable={brand.hasData ? undefined : "No Search Console data synced yet"} sub={brand.hasData ? delta(brand.branded.clicks, brand.prevBranded.clicks) : undefined} />
        <Stat label="Non-branded impressions" value={brand.hasData ? n(brand.nonBranded.impressions) : undefined} unavailable={brand.hasData ? undefined : "No Search Console data synced yet"} sub={brand.hasData ? delta(brand.nonBranded.impressions, brand.prevNonBranded.impressions) : undefined} />
        <Stat label="Social visits (LinkedIn + Instagram)" value={social.hasRows ? n(social.byNetwork.reduce((a, b) => a + b.sessions, 0)) : undefined} unavailable={social.hasRows ? undefined : social.ga4Connected ? "No LinkedIn or Instagram visits recorded in GA4" : "GA4 data not synced yet"} />
      </section>

      <Panel title="Host, sitemap and robots.txt consistency" description="The address the site declares (canonicals, sitemap, robots.txt) must be the address that answers 200. This was the cause of “URL is unknown to Google”." className="mb-4"
        action={<ActionForm action={checkHosts}><Submit variant="secondary" pendingText="Checking…">Run check now</Submit></ActionForm>}>
        {!host ? <p className="text-sm text-muted" data-empty="host">Not run yet. Use “Run check now” (the scheduled indexing job also runs it).</p> : (
          <>
            <dl className="grid gap-3 text-sm sm:grid-cols-4">
              <div><dt className="text-xs text-muted">Declared host</dt><dd>{host.canonicalHost}</dd></div>
              <div><dt className="text-xs text-muted">{host.canonical.url}</dt><dd><Badge tone={host.canonical.status === 200 ? "ok" : "bad"}>{host.canonical.status ?? "no response"}</Badge> {host.canonical.location && <span className="break-all text-xs">→ {host.canonical.location}</span>}</dd></div>
              <div><dt className="text-xs text-muted">{host.alternate.url}</dt><dd><Badge tone={host.alternate.status && host.alternate.status >= 300 && host.alternate.status < 400 ? "ok" : "warn"}>{host.alternate.status ?? "no response"}</Badge> {host.alternate.location && <span className="break-all text-xs">→ {host.alternate.location}</span>}</dd></div>
              <div><dt className="text-xs text-muted">Sitemap</dt><dd>{host.sitemapUrls} URL(s) · robots.txt names {host.robotsSitemap ?? "none"}</dd></div>
            </dl>
            {host.problems.length ? <ul className="mt-3 space-y-2 text-sm" data-host-problems>{host.problems.map((p, i) => <li key={i}><Badge tone={severityTone(p.severity)}>{p.severity}</Badge> {p.message}<span className="block text-xs text-muted">Fix: {p.fix}</span></li>)}</ul> : <p className="mt-3 text-sm text-success" data-host-ok>No inconsistency found at {when(host.checkedAt)}.</p>}
            <p className="mt-2 text-xs text-muted">Checked {when(host.checkedAt)}. Only part of the sitemap is sampled; the full crawl is under Site audit.</p>
          </>
        )}
      </Panel>

      <Panel title="Google indexing status of important pages" description="From stored URL Inspection answers. A page in the sitemap that Google has not been asked about is “not checked”, never “indexed”." className="mb-4"
        action={<ActionForm action={inspectImportant} className="flex items-center gap-3"><label className="flex items-center gap-1.5 text-xs text-muted"><input type="checkbox" name="force" /> re-inspect all</label><Submit pendingText="Asking Google…">Inspect now</Submit></ActionForm>}>
        {!index.property ? <NotConnected what="Google Search Console property" hint="Connect Google and choose a property under Settings → Integrations." /> : (
          <>
            <p className="mb-2 text-xs text-muted">Property: <span className="break-all">{index.property}</span></p>
            {index.outsideProperty > 0 && <p role="alert" data-outside-property className="mb-2 rounded-[10px] border border-line-strong bg-[#fff4de] p-3 text-sm">{index.outsideProperty} of {index.total} URLs are outside this property, so Google cannot report on them. The property must match the host the site declares ({host?.canonicalHost ?? "see the host check"}).</p>}
            <Table>
              <thead><tr><th className={th}>Page</th><th className={th}>Status</th><th className={th}>Last crawl</th><th className={th}>Crawl / indexing allowed</th><th className={th}>Fetch</th><th className={th}>Declared vs Google canonical</th><th className={th}>Sitemap found in</th><th className={th}>Reason and action</th></tr></thead>
              <tbody className="divide-y divide-line">
                {groups.flatMap((g) => index.rows.filter((r) => r.groupLabel === g).map((r, i) => (
                  <tr key={r.path} data-page={r.path}>
                    <td className={`${td} break-all`}>{i === 0 && <span className="block text-xs text-subtle">{g}</span>}{r.path}</td>
                    <td className={td}><Badge tone={stateTone[r.diagnosis.state]}>{stateLabel[r.diagnosis.state]}</Badge></td>
                    <td className={td}>{r.inspection?.lastCrawlTime ? when(r.inspection.lastCrawlTime) : r.inspection ? "not reported" : "—"}</td>
                    <td className={td}>{r.diagnosis.crawlAllowed === null ? "—" : r.diagnosis.crawlAllowed ? "yes" : "no"} / {r.diagnosis.indexingAllowed === null ? "—" : r.diagnosis.indexingAllowed ? "yes" : "no"}</td>
                    <td className={td}>{r.inspection?.pageFetchState ?? "—"}</td>
                    <td className={`${td} break-all text-xs`}>{r.inspection ? <>{r.inspection.userCanonical ?? "none"}<br />{r.inspection.googleCanonical ?? "none"}</> : "—"}</td>
                    <td className={`${td} break-all text-xs`}>{Array.isArray(r.inspection?.sitemaps) && (r.inspection!.sitemaps as string[]).length ? (r.inspection!.sitemaps as string[]).join(", ") : r.inspection ? "none reported" : "—"}</td>
                    <td className={td}>{r.diagnosis.exclusion && <span className="block text-xs text-muted">{r.diagnosis.exclusion}</span>}{r.diagnosis.actions.map((a, j) => <span key={j} className="block text-xs">{a}</span>)}</td>
                  </tr>
                )))}
              </tbody>
            </Table>
            {!index.rows.some((r) => r.group === "internship") && <p className="mt-2 text-xs text-muted">There is no internship page on the site, so none is listed. {!index.rows.some((r) => r.group === "blog") && "The blog has no published articles yet, so it has no URLs to inspect."}</p>}
          </>
        )}
      </Panel>

      <Panel title="Brand search" description={`Search Console queries naming Cognicsa, last ${brand.days} days against the ${brand.days} before. Anonymised queries are not included by Google.`} className="mb-4">
        {!brand.hasData ? <NotConnected what="Search Console query data" hint="No query rows are stored yet. Connect Google and run the Search Console sync (Automation)." /> : (
          <>
            <Table>
              <thead><tr><th className={th}>Search</th><th className={`${th} text-right`}>Impressions</th><th className={`${th} text-right`}>Clicks</th><th className={`${th} text-right`}>CTR</th><th className={`${th} text-right`}>Avg position</th><th className={th}>Previous period</th><th className={th}>Seen as</th></tr></thead>
              <tbody className="divide-y divide-line">{brand.tracked.map((t) => (
                <tr key={t.label} data-brand-query={t.label}>
                  <td className={td}>{t.label}</td>
                  <td className={`${td} text-right`}>{t.cur.impressions ? n(t.cur.impressions) : <span className="text-subtle">none</span>}</td>
                  <td className={`${td} text-right`}>{t.cur.impressions ? n(t.cur.clicks) : "—"}</td>
                  <td className={`${td} text-right`}>{pct(t.cur.ctr)}</td>
                  <td className={`${td} text-right`}>{pos(t.cur.position)}</td>
                  <td className={td}>{t.prev.impressions ? `${n(t.prev.impressions)} impr · ${n(t.prev.clicks)} clicks` : "none"}</td>
                  <td className={`${td} text-xs text-muted`}>{t.seenQueries.join(" · ") || "No matching queries in the data"}</td>
                </tr>))}</tbody>
            </Table>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {([["Top branded queries", brand.topBranded], ["Top non-branded queries", brand.topNonBranded]] as const).map(([title, rows]) => (
                <div key={title}><h3 className="mb-1 text-sm font-semibold">{title}</h3>
                  {rows.length ? <Table><thead><tr><th className={th}>Query</th><th className={`${th} text-right`}>Clicks</th><th className={`${th} text-right`}>Impr.</th><th className={`${th} text-right`}>Pos.</th></tr></thead><tbody className="divide-y divide-line">{rows.map((r) => <tr key={r.query}><td className={`${td} break-all`}>{r.query}</td><td className={`${td} text-right`}>{n(r.clicks)}</td><td className={`${td} text-right`}>{n(r.impressions)}</td><td className={`${td} text-right`}>{pos(r.pos)}</td></tr>)}</tbody></Table> : <p className="text-sm text-muted">No queries in this period.</p>}
                </div>))}
            </div>
          </>
        )}
      </Panel>

      <Panel title="Service pages" description="Which service areas have their own page, and how the covering page performs. Pages are never created automatically." className="mb-4">
        <Table>
          <thead><tr><th className={th}>Service</th><th className={th}>Coverage</th><th className={th}>Page</th><th className={`${th} text-right`}>Clicks</th><th className={`${th} text-right`}>Impr.</th><th className={`${th} text-right`}>Pos.</th><th className={`${th} text-right`}>Sessions</th><th className={`${th} text-right`}>Key events</th><th className={th}>Audit issues</th></tr></thead>
          <tbody className="divide-y divide-line">{services.rows.map((r) => (
            <tr key={r.key} data-service={r.key} title={r.note}>
              <td className={td}>{r.label}<span className="block text-xs text-muted">{r.note}</span></td>
              <td className={td}><Badge tone={r.coverage === "DEDICATED" ? "ok" : r.coverage === "SECTION" ? "warn" : "bad"}>{r.coverage === "DEDICATED" ? "Own page" : r.coverage === "SECTION" ? "Section only" : "Not covered"}</Badge></td>
              <td className={`${td} break-all`}>{r.primary?.path ?? "—"}</td>
              <td className={`${td} text-right`}>{services.hasGsc ? n(r.clicks) : "—"}</td><td className={`${td} text-right`}>{services.hasGsc ? n(r.impressions) : "—"}</td><td className={`${td} text-right`}>{pos(r.position)}</td>
              <td className={`${td} text-right`}>{services.hasGa4 ? n(r.sessions) : "—"}</td><td className={`${td} text-right`}>{services.hasGa4 ? n(r.keyEvents) : "—"}</td>
              <td className={td}>{r.auditIssues ? (r.auditIssues.critical || r.auditIssues.high || r.auditIssues.other ? `${r.auditIssues.critical} critical · ${r.auditIssues.high} high · ${r.auditIssues.other} other` : "none") : "—"}</td>
            </tr>))}</tbody>
        </Table>
        {(!services.hasGsc || !services.hasGa4) && <p className="mt-2 text-xs text-muted">{!services.hasGsc && "Search Console figures appear after the first sync. "}{!services.hasGa4 && "GA4 figures appear after the first GA4 sync."}</p>}
      </Panel>

      <Panel title="Social referrals" description="Visits from LinkedIn and Instagram (GA4 session source) and enquiries the site recorded with a matching campaign source. Counts only; no personal data is stored or sent." className="mb-4">
        <Table>
          <thead><tr><th className={th}>Network</th><th className={`${th} text-right`}>Sessions</th><th className={`${th} text-right`}>Users</th><th className={`${th} text-right`}>Engaged</th><th className={`${th} text-right`}>Key events</th><th className={`${th} text-right`}>Enquiries</th></tr></thead>
          <tbody className="divide-y divide-line">{social.byNetwork.map((r) => <tr key={r.key} data-network={r.key}><td className={td}>{r.label}</td><td className={`${td} text-right`}>{social.ga4Connected ? n(r.sessions) : "—"}</td><td className={`${td} text-right`}>{social.ga4Connected ? n(r.users) : "—"}</td><td className={`${td} text-right`}>{social.ga4Connected ? n(r.engagedSessions) : "—"}</td><td className={`${td} text-right`}>{social.ga4Connected ? n(r.keyEvents) : "—"}</td><td className={`${td} text-right`}>{n(r.enquiries)}</td></tr>)}</tbody>
        </Table>
        {social.unattributedEnquiries > 0 && <p className="mt-2 text-xs text-muted">{social.unattributedEnquiries} social enquiry(ies) came without a campaign source, so they cannot be assigned to LinkedIn or Instagram. Use the tagged links below.</p>}
        {!social.ga4Connected && <p className="mt-2 text-xs text-muted">GA4 is not synced yet, so visit figures are unavailable rather than zero.</p>}
        {social.landing.length > 0 && <div className="mt-4"><h3 className="mb-1 text-sm font-semibold">Social landing pages</h3><Table><thead><tr><th className={th}>Network</th><th className={th}>Landing page</th><th className={`${th} text-right`}>Sessions</th><th className={`${th} text-right`}>Engaged</th><th className={`${th} text-right`}>Key events</th></tr></thead><tbody className="divide-y divide-line">{social.landing.map((l) => <tr key={`${l.network}${l.page}`}><td className={td}>{l.network}</td><td className={`${td} break-all`}>{l.page}</td><td className={`${td} text-right`}>{n(l.sessions)}</td><td className={`${td} text-right`}>{n(l.engagedSessions)}</td><td className={`${td} text-right`}>{n(l.keyEvents)}</td></tr>)}</tbody></Table></div>}
        <div className="mt-4 text-sm"><h3 className="mb-1 font-semibold">Tagged links for profile bios and posts</h3>
          <ul className="space-y-1 text-xs" data-utm-links>{(["linkedin", "instagram"] as const).map((k) => <li key={k}><span className="font-medium capitalize">{k}</span>: <code className="break-all">{socialCampaignUrl(k, "profile-bio", "/", site.url)}</code></li>)}</ul></div>
      </Panel>

      <Panel title="Outstanding indexing fixes" description="Collected from the host check and from Google's own answers." className="mb-4">
        {v.fixes.length ? <ul className="space-y-2 text-sm" data-fixes>{v.fixes.map((f, i) => <li key={i}><Badge tone={severityTone(f.severity)}>{f.severity}</Badge> {f.what}<span className="block text-xs text-muted">Fix: {f.fix}</span></li>)}</ul> : <p className="text-sm text-muted">{index.rows.length && !index.notChecked && host ? "No outstanding fixes reported." : "Nothing reported yet. Run the host check and inspect the important pages."}</p>}
      </Panel>
    </>
  );
}
