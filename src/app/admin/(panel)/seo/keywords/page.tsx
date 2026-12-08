import { requirePage } from "@/lib/auth/session";
import { db } from "@/lib/prisma";
import { can, type Role } from "@/lib/auth/permissions";
import { cannibalisation, coverage, keywordPerformance } from "@/lib/seo/keywords";
import { keywordMetricsAvailable, researchAvailable } from "@/lib/seo/providers";
import { ActionForm, Submit } from "@/components/admin/forms";
import { Badge, NotConnected, PageTitle, Panel, Table, fieldCls, labelCls, td, th } from "@/components/admin/ui";
import { addSeedKeywords, archiveAction, discover, importStudentSet, loadStrategy, maintain, mapPages, opportunities, planTopics, restoreAction, scoreAll, setKeywordStatus, setKeywordVerified, skipPlan } from "./actions";
import { KEYWORD_CATEGORIES, clusterPlans, keywordOverlaps } from "@/lib/seo/student-keywords";
import type { ScoreDetail } from "@/lib/services/growth/keyword-score";
import { basisLabel, basisTone } from "../growth/parts";

function ScoreCell({ k }: { k: { score: number | null; scoreDetail: unknown } }) {
  const d = k.scoreDetail as ScoreDetail | null;
  if (k.score == null || !d) return <span className="text-subtle">not scored</span>;
  return (
    <details><summary className="cursor-pointer"><strong>{Math.round(k.score)}</strong><span className="ml-1 text-xs text-muted">{Math.round(d.measuredShare * 100)}% measured</span></summary>
      <ul className="mt-2 w-64 space-y-1 text-xs">{d.components.map((c) => <li key={c.name}><Badge tone={basisTone[c.source]}>{basisLabel(c.source)}</Badge> <strong>{c.name}</strong> {Math.round(c.value * 100)}% — <span className="text-muted">{c.detail}</span></li>)}</ul>
      <p className="mt-1 text-xs text-muted">Based on {Math.round(d.completeness * 100)}% of the possible inputs; missing inputs are left out, not guessed.</p></details>
  );
}

export default async function KeywordsPage({ searchParams }: { searchParams: Promise<{ category?: string; verify?: string }> }) {
  const user = await requirePage("seo.keywords");
  const manage = can(user.role as Role, "seo.keywords");
  const sp = await searchParams;
  const category = KEYWORD_CATEGORIES.find((c) => c === sp.category);
  const verifyOnly = sp.verify === "1";
  const where = { status: { not: "ARCHIVED" }, ...(category && { category }), ...(verifyOnly && { needsVerification: true }) };
  const [keywords, archived, plans, cov, cannibal, perf, hasVol, hasResearch] = await Promise.all([
    db().keyword.findMany({ where, orderBy: [{ score: { sort: "desc", nulls: "last" } }, { isSeed: "desc" }, { createdAt: "desc" }], take: 300 }),
    db().keyword.findMany({ where: { status: "ARCHIVED" }, orderBy: { archivedAt: "desc" }, take: 100 }),
    db().contentPlan.findMany({ where: { status: "PLANNED" }, orderBy: { createdAt: "desc" }, take: 50 }),
    coverage(), cannibalisation(), keywordPerformance(), keywordMetricsAvailable(), researchAvailable(),
  ]);
  const overlaps = keywordOverlaps((await db().keyword.findMany({ where: { status: { not: "IGNORED" } }, select: { term: true }, take: 1000 })).map((k) => k.term));
  const chip = (on: boolean) => `rounded-full border px-3 py-1 text-xs ${on ? "border-royal bg-royal-soft text-royal" : "border-line text-muted hover:text-navy-900"}`;
  const clusters = Map.groupBy(keywords.filter((k) => k.cluster), (k) => k.cluster!);
  return (
    <>
      <PageTitle title="Keyword research" description="AI expands your seeds into related keywords, classifies intent and clusters them. Search volume and difficulty appear only when a keyword data provider (DataForSEO) is connected." />
      {!hasVol && <div className="mb-4"><NotConnected what="Search volume and difficulty" hint="Connect DataForSEO under AI control centre. Until then these columns show “not available” — the AI never estimates them." /></div>}
      {!hasResearch && <p className="mb-4 text-xs text-muted">No web research provider (Tavily) connected — article drafts will be flagged as unsourced.</p>}

      {manage && (
        <Panel title="Seed keywords" description="One per line or comma-separated.">
          <ActionForm action={addSeedKeywords} resetOnSuccess className="flex flex-wrap items-end gap-3">
            <div className="min-w-64 flex-1"><label className={labelCls} htmlFor="terms">Seeds</label><textarea id="terms" name="terms" rows={2} className={`${fieldCls} h-auto py-2`} placeholder="ai course in bengaluru, python training" /></div>
            <Submit>Save seeds</Submit>
          </ActionForm>
          <div className="mt-4 flex flex-wrap gap-3">
            <ActionForm action={discover}><Submit variant="secondary" pendingText="Researching…">Discover related keywords</Submit></ActionForm>
            <ActionForm action={mapPages}><Submit variant="secondary" pendingText="Mapping…">Suggest target pages</Submit></ActionForm>
            <ActionForm action={scoreAll}><Submit variant="secondary" pendingText="Scoring…">Score opportunities</Submit></ActionForm>
            <ActionForm action={planTopics}><Submit variant="secondary" pendingText="Planning…">Plan blog topics from gaps</Submit></ActionForm>
            <ActionForm action={loadStrategy}><Submit variant="secondary" pendingText="Loading…">Load Cognicsa strategy seeds</Submit></ActionForm>
            <ActionForm action={maintain}><Submit variant="secondary" pendingText="Maintaining…">Run keyword maintenance</Submit></ActionForm>
            <ActionForm action={opportunities}><Submit variant="secondary" pendingText="Analysing…">Find Search Console opportunities</Submit></ActionForm>
            <ActionForm action={importStudentSet}><Submit variant="secondary" pendingText="Importing…">Import student keyword set</Submit></ActionForm>
          </div>
        </Panel>
      )}

      <Panel title={`Keywords (${keywords.length})`} className="mt-4">
        <nav aria-label="Filter keywords" className="mb-3 flex flex-wrap gap-2">
          <a href="/admin/seo/keywords" className={chip(!category && !verifyOnly)}>All</a>
          {KEYWORD_CATEGORIES.map((c) => <a key={c} href={`/admin/seo/keywords?category=${encodeURIComponent(c)}`} className={chip(category === c)}>{c}</a>)}
          <a href="/admin/seo/keywords?verify=1" className={chip(verifyOnly)}>Needs verification</a>
        </nav>
        {keywords.length ? (
          <Table className="max-h-[32rem]"><thead><tr><th className={th}>Keyword</th><th className={th}>Intent</th><th className={th}>Category</th><th className={th}>Priority</th><th className={th}>Location</th><th className={th}>Source</th><th className={th}>Volume</th><th className={th}>Difficulty</th><th className={th}>CPC (USD)</th><th className={th}>Competition</th><th className={th}>Search Console</th><th className={th}>Opportunity score</th><th className={th}>Claim check</th><th className={th}>Status</th></tr></thead>
            <tbody className="divide-y divide-line">{keywords.map((k) => { const p = perf.get(k.term); return (
              <tr key={k.id}><td className={td}>{k.term}{k.isSeed && <span className="ml-2"><Badge tone="info">seed</Badge></span>}{k.role === "PRIMARY" && <span className="ml-2"><Badge tone="ok">primary</Badge></span>}{k.targetPath && <span className="block text-xs text-muted">→ {k.targetPath}</span>}</td>
                <td className={td}>{k.intent ?? "—"}</td><td className={td}>{k.category ?? k.cluster ?? "—"}</td><td className={td}>{k.priority ?? "—"}</td><td className={td}>{k.location ?? "—"}</td><td className={td}>{k.source ?? "—"}{k.researchedAt && <span className="block text-xs text-muted">{k.researchedAt.toISOString().slice(0, 10)}</span>}</td>
                <td className={td}>{k.volume ?? <span className="text-subtle">not available</span>}</td><td className={td}>{k.difficulty ?? <span className="text-subtle">not available</span>}</td>
                <td className={td}>{k.cpc ?? <span className="text-subtle">not available</span>}</td><td className={td}>{k.competition ?? <span className="text-subtle">not available</span>}</td>
                <td className={td}>{p ? `${p.clicks} clicks · pos ${p.position.toFixed(1)}` : <span className="text-subtle">no data</span>}</td>
                <td className={td}><ScoreCell k={k} /></td>
                <td className={td}>{k.needsVerification ? <><span title={k.verificationNote ?? undefined}><Badge tone="warn">needs verification</Badge></span><span className="mt-1 block w-48 text-xs text-muted">{k.verificationNote}</span></> : k.verifiedAt ? <Badge tone="ok">verified</Badge> : <span className="text-subtle">—</span>}
                  {manage && (k.needsVerification || k.verifiedAt) && <ActionForm action={setKeywordVerified} className="mt-1"><input type="hidden" name="id" value={k.id} /><input type="hidden" name="verified" value={k.needsVerification ? "1" : "0"} /><Submit variant="secondary" className="h-8 px-3">{k.needsVerification ? "Confirm offering" : "Re-flag"}</Submit></ActionForm>}</td>
                <td className={td}>{manage ? (
                  <ActionForm action={setKeywordStatus} className="flex gap-1"><input type="hidden" name="id" value={k.id} />
                    <select name="status" defaultValue={k.status} aria-label={`Status of ${k.term}`} className="h-8 rounded-[8px] border border-line-strong text-xs"><option>NEW</option><option>TARGETED</option><option>IGNORED</option></select><Submit variant="secondary" className="h-8 px-3">Set</Submit></ActionForm>
                ) : k.status}{manage && <ActionForm action={archiveAction}><input type="hidden" name="id" value={k.id} /><Submit variant="secondary" className="mt-1 h-7 px-2 text-xs">Archive</Submit></ActionForm>}</td></tr>); })}</tbody></Table>
        ) : <p className="text-sm text-muted">No keywords yet. Add seed keywords above, then discover related terms.</p>}
      </Panel>

      <Panel title={`Archived (${archived.length})`} description="Archiving is reversible and never deletes history or Search Console data." className="mt-4">
        {archived.length ? <Table><thead><tr><th className={th}>Keyword</th><th className={th}>Reason</th><th className={th}>Archived</th><th className={th} /></tr></thead><tbody className="divide-y divide-line">{archived.map((k) => <tr key={k.id} data-archived={k.term}><td className={td}>{k.term}</td><td className={td}>{k.archiveReason}</td><td className={td}>{k.archivedAt?.toISOString().slice(0, 10)}</td><td className={td}>{manage && <ActionForm action={restoreAction}><input type="hidden" name="id" value={k.id} /><Submit variant="secondary" className="h-8 px-3">Restore</Submit></ActionForm>}</td></tr>)}</tbody></Table> : <p className="text-sm text-muted">Nothing archived.</p>}
      </Panel>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel title="Clusters" description="Keywords grouped by topic.">
          {clusters.size ? <ul className="space-y-2 text-sm">{[...clusters].map(([c, ks]) => <li key={c}><strong>{c}</strong> <span className="text-muted">— {ks.map((k) => k.term).join(", ")}</span></li>)}</ul> : <p className="text-sm text-muted">Run discovery to build clusters.</p>}
        </Panel>
        <Panel title="Content coverage" description="Whether the site already has a page for each keyword (word overlap with page titles and content).">
          {cov.length ? <ul className="space-y-1 text-sm">{cov.slice(0, 30).map((c) => <li key={c.term} className="flex items-center justify-between gap-3"><span>{c.term}</span><Badge tone={c.status === "covered" ? "ok" : c.status === "partial" ? "warn" : "bad"}>{c.status}{c.page ? ` · ${c.page}` : ""}</Badge></li>)}</ul> : <p className="text-sm text-muted">No keywords to assess.</p>}
        </Panel>
      </div>

      <Panel title="Keyword cannibalisation" description={cannibal.hasGsc ? "Pages competing for the same query (Search Console) and near-duplicate targets on the site." : "On-site overlap only. Connect Search Console to detect queries where several pages compete."} className="mt-4">
        {cannibal.items.length ? <ul className="space-y-2 text-sm">{cannibal.items.map((c, i) => <li key={i}><Badge tone={c.kind === "search-console" ? "warn" : "muted"}>{c.kind}</Badge> <strong>{c.label}</strong> — {c.detail}<span className="block break-all text-xs text-muted">{c.pages.join(" · ")}</span></li>)}</ul> : <p className="text-sm text-muted">No conflicts detected.</p>}
      </Panel>

      <Panel title="Overlapping keywords" description="Give each group one page. Separate pages for these would compete with each other." className="mt-4">
        {overlaps.length ? <ul className="max-h-72 space-y-1 overflow-auto text-sm">{overlaps.map((o, i) => <li key={i}><Badge tone={o.kind === "duplicate" ? "warn" : "muted"}>{o.kind}</Badge> {o.terms.join("  ·  ")}</li>)}</ul> : <p className="text-sm text-muted">No overlapping keywords.</p>}
      </Panel>

      <Panel title="Suggested pages and blog topics" description="Suggestions only. Nothing is created or published without an administrator." className="mt-4">
        <Table><thead><tr><th className={th}>Category</th><th className={th}>Landing page</th><th className={th}>Blog topic ideas</th></tr></thead><tbody className="divide-y divide-line">{clusterPlans.map((c) => <tr key={c.category}><td className={td}>{c.category}</td><td className={td}><code className="text-xs">{c.landingPage.path}</code> <Badge tone={c.landingPage.exists ? "ok" : "warn"}>{c.landingPage.exists ? "exists" : "not created"}</Badge><span className="mt-1 block text-xs text-muted">{c.landingPage.note}</span></td><td className={td}><ul className="list-disc pl-4 text-sm">{c.blogTopics.map((t) => <li key={t}>{t}</li>)}</ul></td></tr>)}</tbody></Table>
      </Panel>

      <Panel title="Planned blog topics" className="mt-4">
        {plans.length ? <Table><thead><tr><th className={th}>Topic</th><th className={th}>Angle</th><th className={th}>Course</th><th className={th} /></tr></thead><tbody className="divide-y divide-line">{plans.map((p) => <tr key={p.id}><td className={td}>{p.topic}</td><td className={td}>{p.angle}</td><td className={td}>{p.courseSlug}</td><td className={td}>{manage && <ActionForm action={skipPlan}><input type="hidden" name="id" value={p.id} /><Submit variant="secondary" className="h-8 px-3">Skip</Submit></ActionForm>}</td></tr>)}</tbody></Table> : <p className="text-sm text-muted">No planned topics. Generate them from keyword gaps; draft them from the Content page.</p>}
      </Panel>
    </>
  );
}
