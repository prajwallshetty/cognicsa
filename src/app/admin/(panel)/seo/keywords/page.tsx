import { requirePage } from "@/lib/auth/session";
import { db } from "@/lib/prisma";
import { can, type Role } from "@/lib/auth/permissions";
import { Suspense } from "react";
import { keywordPerformanceFor } from "@/lib/seo/keywords";
import { Analysis, AnalysisSkeleton } from "./analysis";
import { SearchBox } from "./search-box";
import { keywordMetricsAvailable, researchAvailable } from "@/lib/seo/providers";
import { ActionForm, Submit } from "@/components/admin/forms";
import { Badge, NotConnected, PageTitle, Panel, Table, fieldCls, labelCls, td, th } from "@/components/admin/ui";
import { addSeedKeywords, archiveAction, discover, importStudentSet, loadStrategy, maintain, mapPages, opportunities, planTopics, restoreAction, scoreAll, setKeywordStatus, setKeywordVerified, skipPlan } from "./actions";
import { KEYWORD_CATEGORIES, clusterPlans } from "@/lib/seo/student-keywords";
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

export default async function KeywordsPage({ searchParams }: { searchParams: Promise<{ category?: string; verify?: string; q?: string; status?: string; page?: string }> }) {
  const user = await requirePage("seo.keywords");
  const manage = can(user.role as Role, "seo.keywords");
  const sp = await searchParams;
  const category = KEYWORD_CATEGORIES.find((c) => c === sp.category);
  const verifyOnly = sp.verify === "1";
  const q = (sp.q ?? "").trim().slice(0, 80);
  const status = (["NEW", "TARGETED", "IGNORED"] as const).find((s) => s === sp.status);
  const PAGE = 50;
  const pageNo = Math.max(1, Math.min(10_000, parseInt(sp.page ?? "1", 10) || 1));
  const where = { status: status ?? { not: "ARCHIVED" }, ...(category && { category }), ...(verifyOnly && { needsVerification: true }), ...(q && { term: { contains: q, mode: "insensitive" as const } }) };
  const [keywords, total, archived, archivedTotal, plans, hasVol, hasResearch] = await Promise.all([
    db().keyword.findMany({ where, orderBy: [{ score: { sort: "desc", nulls: "last" } }, { isSeed: "desc" }, { createdAt: "desc" }, { id: "asc" }], take: PAGE, skip: (pageNo - 1) * PAGE }),
    db().keyword.count({ where }),
    db().keyword.findMany({ where: { status: "ARCHIVED" }, orderBy: { archivedAt: "desc" }, take: 20 }),
    db().keyword.count({ where: { status: "ARCHIVED" } }),
    db().contentPlan.findMany({ where: { status: "PLANNED" }, orderBy: { createdAt: "desc" }, take: 50 }),
    keywordMetricsAvailable(), researchAvailable(),
  ]);
  const perf = await keywordPerformanceFor(keywords.map((k) => k.term));
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const qs = (over: Record<string, string | undefined>) => { const n = new URLSearchParams(); const all = { category, verify: verifyOnly ? "1" : undefined, q: q || undefined, status, page: undefined, ...over }; for (const [k, v] of Object.entries(all)) if (v) n.set(k, v); return `/admin/seo/keywords${n.size ? `?${n}` : ""}`; };
  const chip = (on: boolean) => `rounded-full border px-3 py-1 text-xs ${on ? "border-royal bg-royal-soft text-royal" : "border-line text-muted hover:text-navy-900"}`;
  const clusters = Map.groupBy(keywords.filter((k) => k.cluster), (k) => k.cluster!);
  return (
    <>
      <PageTitle title="Keyword research" description="AI expands your seeds into related keywords, classifies intent and clusters them. Search volume and difficulty appear only when a keyword data provider (DataForSEO) is connected." />
      {!hasVol && <div className="mb-4"><NotConnected what="Search volume and difficulty" hint="Connect DataForSEO under AI control centre. Until then these columns show “not available” — the AI never estimates them." /></div>}
      {!hasResearch && <p className="mb-4 text-xs text-muted">No web research provider (Tavily) connected — article drafts will be flagged as unsourced.</p>}

      {manage && (
        <Panel title="Seed keywords" description="One per line or comma-separated.">
          <ActionForm refreshOnSuccess action={addSeedKeywords} resetOnSuccess className="flex flex-wrap items-end gap-3">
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

      <Panel title={`Keywords (${total.toLocaleString("en-IN")})`} className="mt-4">
        <div className="mb-3 flex flex-wrap items-center gap-3"><SearchBox />{(["NEW", "TARGETED", "IGNORED"] as const).map((s) => <a key={s} href={qs({ status: status === s ? undefined : s })} className={chip(status === s)}>{s.toLowerCase()}</a>)}</div>
        <nav aria-label="Filter keywords" className="mb-3 flex flex-wrap gap-2">
          <a href={qs({ category: undefined, verify: undefined })} className={chip(!category && !verifyOnly)}>All</a>
          {KEYWORD_CATEGORIES.map((c) => <a key={c} href={qs({ category: c, verify: undefined })} className={chip(category === c)}>{c}</a>)}
          <a href={qs({ verify: "1", category: undefined })} className={chip(verifyOnly)}>Needs verification</a>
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
                  {manage && (k.needsVerification || k.verifiedAt) && <ActionForm refreshOnSuccess action={setKeywordVerified} className="mt-1"><input type="hidden" name="id" value={k.id} /><input type="hidden" name="verified" value={k.needsVerification ? "1" : "0"} /><Submit variant="secondary" className="h-8 px-3">{k.needsVerification ? "Confirm offering" : "Re-flag"}</Submit></ActionForm>}</td>
                <td className={td}>{manage ? (
                  <ActionForm refreshOnSuccess action={setKeywordStatus} className="flex gap-1"><input type="hidden" name="id" value={k.id} />
                    <select name="status" defaultValue={k.status} aria-label={`Status of ${k.term}`} className="h-8 rounded-[8px] border border-line-strong text-xs"><option>NEW</option><option>TARGETED</option><option>IGNORED</option></select><Submit variant="secondary" className="h-8 px-3">Set</Submit></ActionForm>
                ) : k.status}{manage && <ActionForm refreshOnSuccess action={archiveAction}><input type="hidden" name="id" value={k.id} /><Submit variant="secondary" className="mt-1 h-7 px-2 text-xs">Archive</Submit></ActionForm>}</td></tr>); })}</tbody></Table>
        ) : <p className="text-sm text-muted">{q || category || status || verifyOnly ? "No keywords match these filters." : "No keywords yet. Add seed keywords above, then discover related terms."}</p>}
        {pages > 1 && <nav aria-label="Pagination" className="mt-3 flex items-center justify-between text-xs text-muted"><span>Page {pageNo} of {pages.toLocaleString("en-IN")} · {PAGE} per page</span><span className="flex gap-2">{pageNo > 1 && <a className={chip(false)} href={qs({ page: String(pageNo - 1) })}>Previous</a>}{pageNo < pages && <a className={chip(false)} href={qs({ page: String(pageNo + 1) })}>Next</a>}</span></nav>}
      </Panel>

      <Panel title={`Archived (${archivedTotal.toLocaleString("en-IN")}${archivedTotal > archived.length ? `, latest ${archived.length} shown` : ""})`} description="Archiving is reversible and never deletes history or Search Console data." className="mt-4">
        {archived.length ? <Table><thead><tr><th className={th}>Keyword</th><th className={th}>Reason</th><th className={th}>Archived</th><th className={th} /></tr></thead><tbody className="divide-y divide-line">{archived.map((k) => <tr key={k.id} data-archived={k.term}><td className={td}>{k.term}</td><td className={td}>{k.archiveReason}</td><td className={td}>{k.archivedAt?.toISOString().slice(0, 10)}</td><td className={td}>{manage && <ActionForm refreshOnSuccess action={restoreAction}><input type="hidden" name="id" value={k.id} /><Submit variant="secondary" className="h-8 px-3">Restore</Submit></ActionForm>}</td></tr>)}</tbody></Table> : <p className="text-sm text-muted">Nothing archived.</p>}
      </Panel>

      <Panel title="Clusters" description="Keywords grouped by topic (this page of results)." className="mt-4">
          {clusters.size ? <ul className="space-y-2 text-sm">{[...clusters].map(([c, ks]) => <li key={c}><strong>{c}</strong> <span className="text-muted">— {ks.map((k) => k.term).join(", ")}</span></li>)}</ul> : <p className="text-sm text-muted">Run discovery to build clusters.</p>}
      </Panel>

      <Suspense fallback={<AnalysisSkeleton />}><Analysis /></Suspense>

      <Panel title="Suggested pages and blog topics" description="Suggestions only. Nothing is created or published without an administrator." className="mt-4">
        <Table><thead><tr><th className={th}>Category</th><th className={th}>Landing page</th><th className={th}>Blog topic ideas</th></tr></thead><tbody className="divide-y divide-line">{clusterPlans.map((c) => <tr key={c.category}><td className={td}>{c.category}</td><td className={td}><code className="text-xs">{c.landingPage.path}</code> <Badge tone={c.landingPage.exists ? "ok" : "warn"}>{c.landingPage.exists ? "exists" : "not created"}</Badge><span className="mt-1 block text-xs text-muted">{c.landingPage.note}</span></td><td className={td}><ul className="list-disc pl-4 text-sm">{c.blogTopics.map((t) => <li key={t}>{t}</li>)}</ul></td></tr>)}</tbody></Table>
      </Panel>

      <Panel title="Planned blog topics" className="mt-4">
        {plans.length ? <Table><thead><tr><th className={th}>Topic</th><th className={th}>Angle</th><th className={th}>Course</th><th className={th} /></tr></thead><tbody className="divide-y divide-line">{plans.map((p) => <tr key={p.id}><td className={td}>{p.topic}</td><td className={td}>{p.angle}</td><td className={td}>{p.courseSlug}</td><td className={td}>{manage && <ActionForm refreshOnSuccess action={skipPlan}><input type="hidden" name="id" value={p.id} /><Submit variant="secondary" className="h-8 px-3">Skip</Submit></ActionForm>}</td></tr>)}</tbody></Table> : <p className="text-sm text-muted">No planned topics. Generate them from keyword gaps; draft them from the Content page.</p>}
      </Panel>
    </>
  );
}
