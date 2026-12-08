import "server-only";
import { db } from "@/lib/prisma";
import { ai, QuotaDeferred } from "@/lib/integrations/ai/orchestrator";
import { parseJson } from "@/lib/integrations/ai/tasks";
import { claimReason } from "./student-keywords";
import { assignRoles, claimSensitive, findDuplicates, heuristicIntent, normTerm, opportunityFrom, priorityFor, relevance } from "./keyword-rules";
import { strategySeeds } from "./strategy";
import { audit as auditLog } from "@/lib/auth/session";

type Log = (m: string) => void;
const ACTIVE = { notIn: ["IGNORED", "ARCHIVED"] };
const BATCH = 60;

/** Adds the Cognicsa strategy seeds that are not tracked yet. Idempotent. */
export async function seedStrategy(log: Log = () => {}) {
  let added = 0;
  for (const s of strategySeeds()) {
    const term = normTerm(s.term);
    const r = await db().keyword.upsert({ where: { term }, create: { term, isSeed: true, needsVerification: claimReason(term) !== null, verificationNote: claimReason(term), source: "strategy", researchedAt: new Date(), cluster: s.area, notes: claimSensitive(term) ? "Claim-sensitive: target the demand, but do not claim free access, affiliation, certificates or placements unless confirmed." : null }, update: { isSeed: true } });
    if (Date.now() - r.createdAt.getTime() < 5000) added++;
  }
  log(`Strategy seeds: ${added} new`);
  return added;
}

/** Archives are soft: the row, its history and any Search Console rows stay, and an administrator can restore it. */
export async function archiveKeyword(id: string, reason: string, duplicateOfId?: string) {
  await db().keyword.update({ where: { id }, data: { status: "ARCHIVED", archivedAt: new Date(), archiveReason: reason.slice(0, 300), duplicateOfId: duplicateOfId ?? null } });
}
export async function restoreKeyword(id: string) {
  await db().keyword.update({ where: { id }, data: { status: "NEW", archivedAt: null, archiveReason: null, duplicateOfId: null } });
}

async function classifyBatch(rows: { id: string; term: string }[], log: Log) {
  const r = await ai("keyword.classify", `Classify these search keywords for Cognicsa, a Bengaluru technology company (custom software, web and mobile apps, ERP/CRM, AI/ML/generative AI, AI automation, agents and chatbots, consulting) that also runs industrial training and internships for engineering students.
For each give: intent (informational|commercial|transactional|navigational), a short cluster name (reuse names for related terms), and relevant (true if it matches what Cognicsa actually offers).
Keywords: ${JSON.stringify(rows.map((x) => x.term))}
Return JSON: {"keywords":[{"term":"...","intent":"...","cluster":"...","relevant":true}]}`, { module: "keywords", priority: "low", validate: (p) => (Array.isArray((p as { keywords?: unknown }).keywords) ? null : "missing keywords array") });
  const out = parseJson<{ keywords: { term: string; intent?: string; cluster?: string; relevant?: boolean }[] }>(r.text).keywords;
  const by = new Map(rows.map((x) => [normTerm(x.term), x.id]));
  let n = 0;
  for (const k of out) {
    const id = by.get(normTerm(k.term ?? ""));
    if (!id) continue;
    const intent = ["informational", "commercial", "transactional", "navigational"].includes(k.intent ?? "") ? k.intent : null;
    await db().keyword.update({ where: { id }, data: { ...(intent ? { intent } : {}), ...(k.cluster ? { cluster: k.cluster.slice(0, 80) } : {}), ...(k.relevant === false ? { notes: "Classified as not matching Cognicsa's services (review before archiving)." } : {}) } });
    n++;
  }
  log(`Classified ${n}/${rows.length} keywords with ${r.provider}${r.cached ? " (cached)" : ""}`);
  return n;
}

/**
 * Daily housekeeping for the keyword database. Order matters: merge duplicates, classify (rules first, then Groq for the
 * rest), assign primary/secondary roles and priorities, then archive what has no business or demand case.
 * Nothing is deleted.
 */
export async function maintainKeywords(log: Log = () => {}) {
  const res = { duplicates: 0, ruleClassified: 0, aiClassified: 0, roles: 0, archived: 0 };
  let deferral: unknown = null;
  let rows = await db().keyword.findMany({ where: { status: ACTIVE }, take: 5000 });

  // 1. Duplicates (no API calls).
  const dups = findDuplicates(rows.map((r) => ({ id: r.id, term: r.term, status: r.status, isSeed: r.isSeed, score: r.score, createdAt: r.createdAt })));
  for (const [dupId, keepId] of dups) {
    const d = rows.find((r) => r.id === dupId)!, k = rows.find((r) => r.id === keepId)!;
    await db().keyword.update({ where: { id: keepId }, data: { cluster: k.cluster ?? d.cluster, intent: k.intent ?? d.intent, volume: k.volume ?? d.volume, difficulty: k.difficulty ?? d.difficulty } });
    await archiveKeyword(dupId, `Duplicate of "${k.term}"`, keepId);
    res.duplicates++;
  }
  if (dups.size) rows = rows.filter((r) => !dups.has(r.id));

  // 2. Intent by rules, then the model for what remains.
  for (const r of rows.filter((x) => !x.intent)) {
    const i = heuristicIntent(r.term);
    if (i) { await db().keyword.update({ where: { id: r.id }, data: { intent: i } }); r.intent = i; res.ruleClassified++; }
  }
  const pending = rows.filter((x) => !x.intent || !x.cluster);
  try {
    for (let i = 0; i < Math.min(pending.length, BATCH * 3); i += BATCH) res.aiClassified += await classifyBatch(pending.slice(i, i + BATCH), log);
  } catch (e) {
    if (e instanceof QuotaDeferred) deferral = e; // finish the rules-based steps, then hand the job back to the queue
    else log(`AI classification skipped: ${e instanceof Error ? e.message : e}`);
  }

  // 3. Roles and priority from the existing opportunity score.
  rows = await db().keyword.findMany({ where: { status: ACTIVE }, take: 5000 });
  const roles = assignRoles(rows.map((r) => ({ id: r.id, cluster: r.cluster, score: r.score, isSeed: r.isSeed })));
  for (const r of rows) {
    const role = roles.get(r.id) ?? null;
    // Without a score there is nothing better than the priority already set (for example by an import).
    const priority = r.score == null && r.priority != null ? r.priority : priorityFor(r.score, r.isSeed);
    if (r.role !== role || r.priority !== priority) { await db().keyword.update({ where: { id: r.id }, data: { role, priority } }); res.roles++; }
  }

  // 4. Archive what has no business or demand case. Targeted keywords and seeds are never archived automatically.
  const ninety = new Date(Date.now() - 90 * 86_400_000);
  const haveGsc = (await db().gscRow.count({ where: { date: { gte: ninety } } })) > 0;
  const seen = haveGsc ? new Set((await db().gscRow.groupBy({ by: ["query"], where: { date: { gte: ninety } } })).map((g) => g.query.toLowerCase())) : new Set<string>();
  for (const r of rows) {
    if (r.isSeed || r.status === "TARGETED") continue;
    if (relevance(r.term) === 0) { await archiveKeyword(r.id, "Off-topic: no overlap with Cognicsa's services"); res.archived++; continue; }
    const old = Date.now() - r.createdAt.getTime() > 120 * 86_400_000;
    if (old && haveGsc && !seen.has(r.term) && (r.score ?? 0) < 20) { await archiveKeyword(r.id, "No Search Console impressions in 90 days and a low opportunity score"); res.archived++; }
  }
  log(`Keywords: ${res.duplicates} duplicates archived, ${res.ruleClassified} classified by rules, ${res.aiClassified} by AI, ${res.roles} role/priority updates, ${res.archived} archived`);
  if (res.duplicates || res.archived) await auditLog(null, "keywords.maintain", "Keyword", undefined, { duplicates: res.duplicates, archived: res.archived }).catch(() => {});
  if (deferral) throw deferral; // the AI part is waiting for provider quota; the job resumes when it returns
  return res;
}

/** New keyword records from real Search Console behaviour (low CTR, just off page one). No AI and no quota used. */
export async function gscOpportunities(log: Log = () => {}) {
  const since = new Date(Date.now() - 28 * 86_400_000);
  const g = await db().gscRow.groupBy({ by: ["query"], where: { date: { gte: since } }, _sum: { clicks: true, impressions: true }, _avg: { position: true } });
  if (!g.length) { log("No Search Console data yet: nothing to analyse."); return { found: 0, created: 0, updated: 0, hasGsc: false }; }
  const existing = new Map((await db().keyword.findMany({ select: { id: true, term: true, status: true }, take: 10000 })).map((k) => [k.term, k]));
  let found = 0, created = 0, updated = 0;
  for (const q of g) {
    const opp = opportunityFrom({ query: q.query, clicks: q._sum.clicks ?? 0, impressions: q._sum.impressions ?? 0, position: q._avg.position ?? 99 });
    if (!opp) continue;
    found++;
    const term = normTerm(q.query);
    const ex = existing.get(term);
    if (ex) { if (ex.status !== "ARCHIVED") { await db().keyword.update({ where: { id: ex.id }, data: { notes: opp.note, researchedAt: new Date() } }); updated++; } continue; }
    if (created >= 50) continue;
    await db().keyword.create({ data: { term, needsVerification: claimReason(term) !== null, verificationNote: claimReason(term), source: "gsc", researchedAt: new Date(), notes: opp.note, intent: heuristicIntent(term) } });
    created++;
  }
  log(`Search Console opportunities: ${found} found, ${created} new keywords, ${updated} refreshed`);
  return { found, created, updated, hasGsc: true };
}
