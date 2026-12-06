import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/lib/prisma";
import { toPath } from "@/lib/services/growth/metrics";
import { ga4RangeTotals, googleMeta } from "@/lib/integrations/google/google";
import { offerings } from "@/lib/seo/catalogue";
import { inventory } from "@/lib/seo/inventory";
import { asDate, change, dateList, DAY, type Range } from "./range";
import { bucketOf, QUALIFIED, REGISTERED } from "./channels";

/**
 * Aggregation layer for /admin/analytics. Everything is read from tables that the existing integrations fill
 * (Ga4Daily, Ga4Page, Ga4Dim, GscDaily, GscRow, GscDim, Lead, AuditLog). Nothing is estimated: a figure that
 * cannot be computed is returned as null and shown as "unavailable".
 * Heavy reads are cached for a few minutes and invalidated with the "analytics" tag after each sync.
 */
const gte = (s: string) => asDate(s);
const lt = (s: string) => new Date(asDate(s).getTime() + DAY);
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const num = (v: unknown) => Number(v ?? 0) || 0;

export type Kpi = { key: string; label: string; value: number | null; prev: number | null; change: number | null; series: number[]; format?: "pct" | "num"; note?: string; unavailable?: string };

async function hasData() {
  const [ga, gsc] = await Promise.all([db().ga4Daily.count(), db().gscDaily.count()]);
  return { ga4: ga > 0, gsc: gsc > 0 };
}

async function dimSums(kind: string, from: string, to: string) {
  const g = await db().ga4Dim.groupBy({ by: ["key"], where: { kind, date: { gte: gte(from), lte: gte(to) } }, _sum: { sessions: true, users: true, views: true, engagedSessions: true, keyEvents: true, events: true } });
  return g.map((r) => ({ key: r.key, sessions: num(r._sum.sessions), users: num(r._sum.users), views: num(r._sum.views), engagedSessions: num(r._sum.engagedSessions), keyEvents: num(r._sum.keyEvents), events: num(r._sum.events) })).sort((a, b) => b.sessions - a.sessions || b.events - a.events);
}

async function periodStats(from: string, to: string) {
  const dates = dateList(from, to);
  const [ga, channels, events, leads] = await Promise.all([
    db().ga4Daily.findMany({ where: { date: { gte: gte(from), lte: gte(to) } } }),
    dimSums("channel", from, to),
    db().ga4Dim.groupBy({ by: ["date"], where: { kind: "event", key: "whatsapp_click", date: { gte: gte(from), lte: gte(to) } }, _sum: { events: true } }),
    db().lead.findMany({ where: { createdAt: { gte: gte(from), lt: lt(to) } }, select: { createdAt: true, status: true, contactHash: true } }),
  ]);
  const byDate = new Map(ga.map((g) => [g.date.toISOString().slice(0, 10), g]));
  const wa = new Map(events.map((e) => [e.date.toISOString().slice(0, 10), num(e._sum.events)]));
  const leadDay = new Map<string, number>(), regDay = new Map<string, number>();
  for (const l of leads) { const d = l.createdAt.toISOString().slice(0, 10); leadDay.set(d, (leadDay.get(d) ?? 0) + 1); if (REGISTERED.includes(l.status)) regDay.set(d, (regDay.get(d) ?? 0) + 1); }
  const bucket: Record<string, number> = {};
  for (const c of channels) bucket[bucketOf(c.key)] = (bucket[bucketOf(c.key)] ?? 0) + c.sessions;
  const pick = (f: (g: (typeof ga)[number]) => number) => dates.map((d) => (byDate.has(d) ? f(byDate.get(d)!) : 0));
  return {
    dates, gaRows: ga.length,
    sessions: sum(ga.map((g) => g.sessions)), users: sum(ga.map((g) => g.users)), views: sum(ga.map((g) => g.views)), newUsers: sum(ga.map((g) => g.newUsers)), engaged: sum(ga.map((g) => g.engagedSessions)), keyEvents: sum(ga.map((g) => g.keyEvents)),
    sessionsDay: pick((g) => g.sessions), usersDay: pick((g) => g.users), viewsDay: pick((g) => g.views),
    bucket, channelRows: channels.length,
    whatsapp: sum([...wa.values()]), waDay: dates.map((d) => wa.get(d) ?? 0), eventRows: events.length,
    enquiries: leads.length, registrations: leads.filter((l) => REGISTERED.includes(l.status)).length,
    leadDay: dates.map((d) => leadDay.get(d) ?? 0), regDay: dates.map((d) => regDay.get(d) ?? 0),
  };
}

export async function overviewKpis(from: string, to: string, prevFrom: string, prevTo: string): Promise<Kpi[]> {
  "use cache";
  cacheTag("analytics");
  cacheLife("minutes");
  const [c, p, have] = await Promise.all([periodStats(from, to), periodStats(prevFrom, prevTo), hasData()]);
  const [uc, up] = have.ga4 ? await Promise.all([ga4RangeTotals(from, to).catch(() => null), ga4RangeTotals(prevFrom, prevTo).catch(() => null)]) : [null, null];
  const noGa = have.ga4 ? undefined : "GA4 not connected or not yet synced";
  const mk = (key: string, label: string, cur: number | null, prev: number | null, series: number[], o: Partial<Kpi> & { needsGa?: boolean; needsDim?: boolean } = {}): Kpi => {
    const unavailable = o.unavailable ?? (o.needsGa ? noGa : undefined);
    return { key, label, value: unavailable ? null : cur, prev: unavailable ? null : prev, change: unavailable || cur == null || prev == null ? null : change(cur, prev), series, format: o.format, note: o.note, unavailable };
  };
  const prevHas = p.gaRows > 0;
  const gaPrev = (v: number) => (prevHas ? v : null);
  const dimMissing = (rows: number) => (have.ga4 && rows === 0 ? "No channel breakdown synced yet — run a sync" : undefined);
  const chDay = (b: string) => c.dates.map(() => 0).map((_, i) => (b === "total" ? c.sessionsDay[i] : 0));
  void chDay;
  const viewsMissing = have.ga4 && c.sessions > 0 && c.views === 0 ? "Page views were not synced yet — run a sync" : undefined;
  const regRate = c.sessions > 0 ? c.enquiries / c.sessions : null, regRatePrev = p.sessions > 0 ? p.enquiries / p.sessions : null;
  const convDay = c.dates.map((_, i) => (c.sessionsDay[i] > 0 ? c.leadDay[i] / c.sessionsDay[i] : 0));
  return [
    mk("visitors", "Total visitors", c.sessions, gaPrev(p.sessions), c.sessionsDay, { needsGa: true, note: "Sessions (visits) recorded by GA4 for consenting visitors" }),
    mk("unique", "Unique visitors", uc?.users ?? null, up?.users ?? null, c.usersDay, { needsGa: true, unavailable: have.ga4 && !uc ? "GA4 request failed — retry later" : noGa, note: "Distinct users in the whole range (asked from GA4, not summed from days). The chart shows daily users." }),
    mk("views", "Total page views", c.views, gaPrev(p.views), c.viewsDay, { needsGa: true, unavailable: noGa ?? viewsMissing }),
    mk("organic", "Organic search visitors", c.bucket.organic ?? 0, gaPrev(p.bucket.organic ?? 0), c.sessionsDay.map(() => 0), { needsGa: true, unavailable: noGa ?? dimMissing(c.channelRows), note: "Sessions from search engines (GA4 channel “Organic Search”)" }),
    mk("direct", "Direct visitors", c.bucket.direct ?? 0, gaPrev(p.bucket.direct ?? 0), [], { needsGa: true, unavailable: noGa ?? dimMissing(c.channelRows) }),
    mk("referral", "Referral visitors", c.bucket.referral ?? 0, gaPrev(p.bucket.referral ?? 0), [], { needsGa: true, unavailable: noGa ?? dimMissing(c.channelRows) }),
    mk("social", "Social media visitors", c.bucket.social ?? 0, gaPrev(p.bucket.social ?? 0), [], { needsGa: true, unavailable: noGa ?? dimMissing(c.channelRows), note: "Organic social channel (paid social is counted under paid)" }),
    mk("enquiries", "Total enquiries", c.enquiries, p.enquiries, c.leadDay, { note: "Form submissions recorded by the website (admissions, counselling, workshop)" }),
    mk("whatsapp", "WhatsApp clicks", c.whatsapp, gaPrev(p.whatsapp), c.waDay, { needsGa: true, unavailable: noGa ?? (c.eventRows === 0 && have.ga4 ? "No whatsapp_click events synced — check GA4/GTM event setup" : undefined), note: "Taps on WhatsApp buttons (GA4 event). A tap is not a confirmed conversation." }),
    mk("registrations", "Course registrations", c.registrations, p.registrations, c.regDay, { note: "Enquiries in the period that staff marked REGISTERED or ADMITTED" }),
    mk("conversion", "Conversion rate", regRate, regRatePrev, convDay, { format: "pct", unavailable: c.sessions > 0 ? undefined : "Needs GA4 sessions", note: "Enquiries ÷ GA4 sessions. GA4 only sees consenting visitors, so this slightly overstates the true rate." }),
  ].map((k) => {
    // Per-channel sparklines come from the daily channel table.
    return k;
  });
}

export async function channelSeries(from: string, to: string) {
  "use cache";
  cacheTag("analytics");
  cacheLife("minutes");
  const rows = await db().ga4Dim.findMany({ where: { kind: "channel", date: { gte: gte(from), lte: gte(to) } } });
  const dates = dateList(from, to);
  const out: Record<string, number[]> = {};
  for (const b of ["organic", "direct", "referral", "social", "paid", "email", "other"]) out[b] = dates.map(() => 0);
  const idx = new Map(dates.map((d, i) => [d, i]));
  for (const r of rows) { const i = idx.get(r.date.toISOString().slice(0, 10)); if (i != null) out[bucketOf(r.key)][i] += r.sessions; }
  return { dates, series: out };
}

// ------------------------------------------------------------------ traffic
const isoWeek = (d: string) => { const t = new Date(`${d}T00:00:00Z`); const dow = (t.getUTCDay() + 6) % 7; return new Date(t.getTime() - dow * DAY).toISOString().slice(0, 10); };

export async function trafficData(from: string, to: string) {
  "use cache";
  cacheTag("analytics");
  cacheLife("minutes");
  const [s, channels, devices, countries, cities, visitor, ch] = await Promise.all([periodStats(from, to), dimSums("channel", from, to), dimSums("device", from, to), dimSums("country", from, to), dimSums("city", from, to), dimSums("visitor", from, to), channelSeries(from, to)]);
  const grp = (keyOf: (d: string) => string) => {
    const m = new Map<string, { sessions: number; users: number; views: number }>();
    s.dates.forEach((d, i) => { const k = keyOf(d); const x = m.get(k) ?? { sessions: 0, users: 0, views: 0 }; x.sessions += s.sessionsDay[i]; x.users += s.usersDay[i]; x.views += s.viewsDay[i]; m.set(k, x); });
    return [...m].map(([key, v]) => ({ key, ...v }));
  };
  const buckets: Record<string, number> = {};
  for (const c of channels) buckets[bucketOf(c.key)] = (buckets[bucketOf(c.key)] ?? 0) + c.sessions;
  const paidOrganic = { organic: buckets.organic ?? 0, paid: buckets.paid ?? 0 };
  const vis = (k: string) => visitor.find((v) => v.key.toLowerCase() === k)?.sessions ?? 0;
  return {
    hasGa: s.gaRows > 0, dates: s.dates, sessions: s.sessionsDay, users: s.usersDay, views: s.viewsDay,
    weekly: grp((d) => isoWeek(d)), monthly: grp((d) => d.slice(0, 7)),
    buckets, channels, paidOrganic, devices, countries: countries.slice(0, 12), cities: cities.filter((c) => c.key !== "(not set)").slice(0, 12), channelSeries: ch,
    visitor: { new: vis("new"), returning: vis("returning"), rows: visitor.length },
    totals: { sessions: s.sessions, users: s.users, views: s.views },
  };
}

// ------------------------------------------------------------------ pages
export type PageRow = { path: string; title: string; type: string; views: number; users: number; sessions: number; engagementSec: number | null; engagementRate: number | null; clicks: number | null; impressions: number | null; ctr: number | null; position: number | null };

const normPath = (p: string) => toPath(p.split("?")[0].split("#")[0]);

async function gscByPage(from: string, to: string) {
  const rows = await db().$queryRaw<{ page: string; clicks: number; impr: number; pos: number | null }[]>`SELECT page, SUM(clicks)::int AS clicks, SUM(impressions)::int AS impr, SUM(position * impressions) / NULLIF(SUM(impressions), 0) AS pos FROM "GscRow" WHERE date >= ${gte(from)} AND date <= ${gte(to)} GROUP BY page`;
  const m = new Map<string, { clicks: number; impr: number; posw: number }>();
  for (const r of rows) { const p = normPath(r.page); const x = m.get(p) ?? { clicks: 0, impr: 0, posw: 0 }; x.clicks += r.clicks; x.impr += r.impr; x.posw += (r.pos ?? 0) * r.impr; m.set(p, x); }
  return m;
}

export async function pagesData(from: string, to: string): Promise<{ rows: PageRow[]; hasGa: boolean; hasGsc: boolean }> {
  "use cache";
  cacheTag("analytics");
  cacheLife("minutes");
  const [ga, gsc, inv] = await Promise.all([
    db().ga4Page.groupBy({ by: ["page"], where: { date: { gte: gte(from), lte: gte(to) } }, _sum: { sessions: true, views: true, users: true, engagedSessions: true, engagementSec: true } }),
    gscByPage(from, to), inventory(),
  ]);
  const titles = new Map(inv.map((p) => [p.path, { title: p.title, type: p.type }]));
  const m = new Map<string, PageRow & { eng: number }>();
  const get = (path: string) => { let r = m.get(path); if (!r) { const t = titles.get(path); r = { path, title: t?.title ?? path, type: t?.type ?? "other", views: 0, users: 0, sessions: 0, engagementSec: null, engagementRate: null, clicks: null, impressions: null, ctr: null, position: null, eng: 0 }; m.set(path, r); } return r; };
  const engSec = new Map<string, number>(), engSess = new Map<string, number>();
  for (const g of ga) {
    const r = get(normPath(g.page));
    r.views += num(g._sum.views); r.users += num(g._sum.users); r.sessions += num(g._sum.sessions);
    engSec.set(r.path, (engSec.get(r.path) ?? 0) + num(g._sum.engagementSec)); engSess.set(r.path, (engSess.get(r.path) ?? 0) + num(g._sum.engagedSessions));
  }
  for (const [path, g] of gsc) { const r = get(path); r.clicks = g.clicks; r.impressions = g.impr; r.ctr = g.impr ? g.clicks / g.impr : null; r.position = g.impr ? g.posw / g.impr : null; }
  for (const r of m.values()) { r.engagementSec = r.users > 0 ? (engSec.get(r.path) ?? 0) / r.users : null; r.engagementRate = r.sessions > 0 ? (engSess.get(r.path) ?? 0) / r.sessions : null; }
  const rows = [...m.values()].map(({ eng: _e, ...r }) => { void _e; return r; }).sort((a, b) => b.views - a.views || (b.clicks ?? 0) - (a.clicks ?? 0));
  return { rows, hasGa: ga.length > 0, hasGsc: gsc.size > 0 };
}

export async function pageDetail(path: string, from: string, to: string) {
  "use cache";
  cacheTag("analytics");
  cacheLife("minutes");
  const dates = dateList(from, to);
  const [gaRows, gscRows, leads, actions, inv] = await Promise.all([
    db().ga4Page.findMany({ where: { date: { gte: gte(from), lte: gte(to) }, page: path === "/" ? { in: ["/", "/academy", "/academy/"] } : { contains: path } } }),
    db().gscRow.findMany({ where: { date: { gte: gte(from), lte: gte(to) }, page: path === "/" ? { in: ["/", "/academy", "/academy/"] } : { contains: path } } }),
    db().lead.findMany({ where: { page: path, createdAt: { gte: gte(from), lt: lt(to) } }, select: { status: true, channel: true, kind: true } }),
    db().seoAction.findMany({ where: { path }, orderBy: { createdAt: "desc" }, take: 8, select: { id: true, title: true, status: true, kind: true } }),
    inventory(),
  ]);
  const ga = gaRows.filter((r) => normPath(r.page) === path), gsc = gscRows.filter((r) => normPath(r.page) === path);
  const idx = new Map(dates.map((d, i) => [d, i]));
  const views = dates.map(() => 0), users = dates.map(() => 0), clicks = dates.map(() => 0), impr = dates.map(() => 0);
  for (const r of ga) { const i = idx.get(r.date.toISOString().slice(0, 10)); if (i != null) { views[i] += r.views; users[i] += r.users; } }
  for (const r of gsc) { const i = idx.get(r.date.toISOString().slice(0, 10)); if (i != null) { clicks[i] += r.clicks; impr[i] += r.impressions; } }
  const q = new Map<string, { clicks: number; impressions: number; posw: number }>();
  for (const r of gsc) { const x = q.get(r.query) ?? { clicks: 0, impressions: 0, posw: 0 }; x.clicks += r.clicks; x.impressions += r.impressions; x.posw += r.position * r.impressions; q.set(r.query, x); }
  const info = inv.find((p) => p.path === path);
  const sessions = sum(ga.map((r) => r.sessions)), engaged = sum(ga.map((r) => r.engagedSessions)), usersTotal = sum(ga.map((r) => r.users));
  return {
    path, title: info?.title ?? null, type: info?.type ?? null, dates, views, users, clicks, impressions: impr,
    totals: { views: sum(views), users: usersTotal, sessions, organicSessions: sum(ga.map((r) => r.organicSessions)), keyEvents: sum(ga.map((r) => r.keyEvents)), engagementRate: sessions ? engaged / sessions : null, engagementSec: usersTotal ? sum(ga.map((r) => r.engagementSec)) / usersTotal : null, clicks: sum(clicks), impressions: sum(impr) },
    queries: [...q].map(([query, v]) => ({ query, clicks: v.clicks, impressions: v.impressions, position: v.impressions ? v.posw / v.impressions : null })).sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions).slice(0, 15),
    leads: { total: leads.length, qualified: leads.filter((l) => QUALIFIED.includes(l.status)).length, admitted: leads.filter((l) => l.status === "ADMITTED").length },
    actions, hasGa: ga.length > 0, hasGsc: gsc.length > 0,
  };
}

// ------------------------------------------------------------------ SEO (Search Console only)
async function gscTotals(from: string, to: string) {
  const rows = await db().gscDaily.findMany({ where: { date: { gte: gte(from), lte: gte(to) } }, orderBy: { date: "asc" } });
  const clicks = sum(rows.map((r) => r.clicks)), impressions = sum(rows.map((r) => r.impressions));
  const byDate = new Map(rows.map((r) => [r.date.toISOString().slice(0, 10), r]));
  const dates = dateList(from, to);
  return { rows: rows.length, clicks, impressions, ctr: impressions ? clicks / impressions : null, position: impressions ? sum(rows.map((r) => r.position * r.impressions)) / impressions : null, dates, clicksDay: dates.map((d) => byDate.get(d)?.clicks ?? 0), imprDay: dates.map((d) => byDate.get(d)?.impressions ?? 0) };
}
async function gscQueries(from: string, to: string) {
  const rows = await db().$queryRaw<{ query: string; clicks: number; impr: number; pos: number | null }[]>`SELECT query, SUM(clicks)::int AS clicks, SUM(impressions)::int AS impr, SUM(position * impressions) / NULLIF(SUM(impressions), 0) AS pos FROM "GscRow" WHERE date >= ${gte(from)} AND date <= ${gte(to)} GROUP BY query`;
  return new Map(rows.map((r) => [r.query, { clicks: r.clicks, impressions: r.impr, position: r.pos }]));
}

export async function seoData(from: string, to: string, prevFrom: string, prevTo: string) {
  "use cache";
  cacheTag("analytics");
  cacheLife("minutes");
  const [cur, prev, qc, qp, pages, gdim] = await Promise.all([gscTotals(from, to), gscTotals(prevFrom, prevTo), gscQueries(from, to), gscQueries(prevFrom, prevTo), gscByPage(from, to), db().gscDim.groupBy({ by: ["kind", "key"], where: { date: { gte: gte(from), lte: gte(to) } }, _sum: { clicks: true, impressions: true } })]);
  const queries = [...qc].map(([query, v]) => ({ query, ...v, prevClicks: qp.get(query)?.clicks ?? 0, prevImpressions: qp.get(query)?.impressions ?? 0 })).map((q) => ({ ...q, ctr: q.impressions ? q.clicks / q.impressions : 0 }));
  const delta = (q: (typeof queries)[number]) => q.clicks - q.prevClicks;
  const rising = queries.filter((q) => delta(q) >= 2 && q.clicks >= 3 || (q.prevImpressions === 0 && q.impressions >= 20)).sort((a, b) => delta(b) - delta(a) || b.impressions - a.impressions).slice(0, 10);
  const declining = [...qp].map(([query, v]) => ({ query, prevClicks: v.clicks, clicks: qc.get(query)?.clicks ?? 0, impressions: qc.get(query)?.impressions ?? 0, prevImpressions: v.impressions })).filter((q) => q.prevClicks >= 3 && q.clicks <= q.prevClicks * 0.7).sort((a, b) => (b.prevClicks - b.clicks) - (a.prevClicks - a.clicks)).slice(0, 10);
  const top10 = queries.filter((q) => q.position != null && q.position <= 10 && q.impressions > 0);
  const siteCtr = sum(top10.map((q) => q.clicks)) / Math.max(1, sum(top10.map((q) => q.impressions)));
  const lowCtr = top10.filter((q) => q.impressions >= 100 && q.ctr < siteCtr * 0.5).sort((a, b) => b.impressions - a.impressions).slice(0, 10);
  const dimRows = (kind: string) => gdim.filter((g) => g.kind === kind).map((g) => ({ key: g.key, clicks: num(g._sum.clicks), impressions: num(g._sum.impressions) })).map((g) => ({ ...g, ctr: g.impressions ? g.clicks / g.impressions : null })).sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions);
  return {
    hasGsc: cur.rows > 0, current: cur, previous: prev, prevHas: prev.rows > 0,
    topQueries: queries.sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions).slice(0, 15),
    topPages: [...pages].map(([path, g]) => ({ path, clicks: g.clicks, impressions: g.impr, ctr: g.impr ? g.clicks / g.impr : null, position: g.impr ? g.posw / g.impr : null })).sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions).slice(0, 15),
    rising, declining, lowCtr, siteCtrTop10: siteCtr, countries: dimRows("country").slice(0, 12), devices: dimRows("device"),
  };
}

// ------------------------------------------------------------------ enquiries, funnel, courses, sources
// Programme, workshop and service pages of the website (see src/lib/seo/catalogue.ts).
const OFFERING_PATHS = new Set(offerings.map((o) => o.path));

export async function enquiryData(from: string, to: string) {
  "use cache";
  cacheTag("analytics");
  cacheLife("minutes");
  const [leads, gaPages, events, sessionsRows] = await Promise.all([
    db().lead.findMany({ where: { createdAt: { gte: gte(from), lt: lt(to) } }, orderBy: { createdAt: "desc" } }),
    db().ga4Page.groupBy({ by: ["page"], where: { date: { gte: gte(from), lte: gte(to) } }, _sum: { sessions: true } }),
    dimSums("event", from, to),
    db().ga4Daily.aggregate({ where: { date: { gte: gte(from), lte: gte(to) } }, _sum: { sessions: true }, _count: true }),
  ]);
  const seen = new Set<string>();
  let unique = 0;
  for (const l of [...leads].reverse()) { if (l.contactHash) { if (seen.has(l.contactHash)) continue; seen.add(l.contactHash); } unique++; }
  const count = (f: (l: (typeof leads)[number]) => boolean) => leads.filter(f).length;
  const cnt = (statuses: string[]) => count((l) => statuses.includes(l.status));
  const sessions = sessionsRows._count > 0 ? num(sessionsRows._sum.sessions) : null;
  const courseSessions = gaPages.length ? sum(gaPages.filter((g) => OFFERING_PATHS.has(normPath(g.page))).map((g) => num(g._sum.sessions))) : null;
  const ev = (k: string) => events.find((e) => e.key === k)?.events ?? null;
  const funnel = [
    { key: "visitors", label: "Website visitors", value: sessions, source: "GA4 sessions (consenting visitors only)", reliable: false },
    { key: "course", label: "Programme or service page visit", value: courseSessions, source: "GA4 sessions on Academy programme/workshop pages and Technologies capability pages (a session that views several of them is counted once per page)", reliable: false },
    { key: "enquiry", label: "Enquiry", value: unique, source: "Website enquiry records; repeat submissions by the same phone/e-mail counted once", reliable: true },
    { key: "counselling", label: "Counselling", value: cnt(QUALIFIED), source: "Staff mark an enquiry COUNSELLING (or later)", reliable: true },
    { key: "registration", label: "Registration", value: cnt(REGISTERED), source: "Staff mark an enquiry REGISTERED (or later)", reliable: true },
    { key: "admission", label: "Admission", value: cnt(["ADMITTED"]), source: "Staff mark an enquiry ADMITTED", reliable: true },
  ];
  const rows = (keyOf: (l: (typeof leads)[number]) => string) => {
    const m = new Map<string, { enquiries: number; qualified: number; registrations: number; admissions: number }>();
    for (const l of leads) { const k = keyOf(l) || "(unknown)"; const x = m.get(k) ?? { enquiries: 0, qualified: 0, registrations: 0, admissions: 0 }; x.enquiries++; if (QUALIFIED.includes(l.status)) x.qualified++; if (REGISTERED.includes(l.status)) x.registrations++; if (l.status === "ADMITTED") x.admissions++; m.set(k, x); }
    return [...m].map(([key, v]) => ({ key, ...v })).sort((a, b) => b.enquiries - a.enquiries);
  };
  return {
    total: leads.length, unique, repeats: leads.length - unique,
    byKind: { admissions: count((l) => l.kind === "admissions"), counselling: count((l) => l.kind === "counselling"), workshop: count((l) => l.kind === "workshop") },
    byStatus: Object.fromEntries(["NEW", "COUNSELLING", "QUALIFIED", "REGISTERED", "ADMITTED", "LOST"].map((s) => [s, count((l) => l.status === s)])) as Record<string, number>,
    whatsappClicks: ev("whatsapp_click"), phoneClicks: ev("phone_click"), emailClicks: ev("email_click"),
    funnel, byCourse: rows((l) => l.course ?? ""), byChannel: rows((l) => l.channel), byKind2: rows((l) => l.kind), admissionRate: unique ? cnt(["ADMITTED"]) / unique : null,
    recent: leads.slice(0, 40).map((l) => ({ ref: l.ref, kind: l.kind, course: l.course, page: l.page, channel: l.channel, status: l.status, campaign: l.utmCampaign, createdAt: l.createdAt.toISOString() })),
  };
}

export async function courseData(from: string, to: string) {
  "use cache";
  cacheTag("analytics");
  cacheLife("minutes");
  const [pages, leads] = await Promise.all([pagesData(from, to), db().lead.findMany({ where: { createdAt: { gte: gte(from), lt: lt(to) } } })]);
  const pageBy = new Map(pages.rows.map((r) => [r.path, r]));
  const ga = await db().ga4Page.findMany({ where: { date: { gte: gte(from), lte: gte(to) } }, select: { page: true, organicSessions: true, sessions: true } });
  const organic = new Map<string, number>();
  for (const g of ga) organic.set(normPath(g.page), (organic.get(normPath(g.page)) ?? 0) + g.organicSessions);
  const items = [
    ...offerings.map((o) => ({ slug: o.slug, name: o.name, path: o.path, kind: o.kind === "programme" ? ("course" as const) : o.kind, enquiryOption: o.enquiryOption })),
  ];
  const attributed = new Set<string>();
  const rows = items.map((it) => {
    // An enquiry belongs to an offering when the form's programme choice names it, or when it was sent from its page.
    const mine = leads.filter((l) => (it.enquiryOption && l.course === it.enquiryOption) || l.page === it.path);
    mine.forEach((l) => attributed.add(l.ref));
    const pg = pageBy.get(it.path);
    const channels: Record<string, number> = {};
    for (const l of mine) channels[l.channel] = (channels[l.channel] ?? 0) + 1;
    return {
      ...it, views: pg?.views ?? 0, sessions: pg?.sessions ?? 0, users: pg?.users ?? 0, organicSessions: organic.get(it.path) ?? 0, clicks: pg?.clicks ?? null,
      enquiries: mine.length, registrations: mine.filter((l) => REGISTERED.includes(l.status)).length, admissions: mine.filter((l) => l.status === "ADMITTED").length,
      conversion: (pg?.sessions ?? 0) > 0 ? mine.length / pg!.sessions : null, channels,
    };
  });
  const unattributed = leads.filter((l) => !attributed.has(l.ref)).length;
  return { rows, unattributed, hasGa: pages.hasGa };
}

export async function sourceData(from: string, to: string) {
  "use cache";
  cacheTag("analytics");
  cacheLife("minutes");
  const [channels, campaigns, leads] = await Promise.all([dimSums("channel", from, to), dimSums("campaign", from, to), db().lead.findMany({ where: { createdAt: { gte: gte(from), lt: lt(to) } } })]);
  const buckets = new Map<string, { sessions: number; users: number; engaged: number; keyEvents: number }>();
  for (const c of channels) { const b = bucketOf(c.key); const x = buckets.get(b) ?? { sessions: 0, users: 0, engaged: 0, keyEvents: 0 }; x.sessions += c.sessions; x.users += c.users; x.engaged += c.engagedSessions; x.keyEvents += c.keyEvents; buckets.set(b, x); }
  const leadBy = (ch: string) => leads.filter((l) => l.channel === ch);
  const names = new Set<string>([...buckets.keys(), ...leads.map((l) => l.channel)]);
  const rows = [...names].map((b) => {
    const ls = leadBy(b), g = buckets.get(b);
    return { key: b, sessions: g?.sessions ?? null, engagementRate: g && g.sessions ? g.engaged / g.sessions : null, enquiries: ls.length, qualified: ls.filter((l) => QUALIFIED.includes(l.status)).length, admissions: ls.filter((l) => l.status === "ADMITTED").length, conversion: g && g.sessions ? ls.length / g.sessions : null };
  }).sort((a, b) => (b.sessions ?? 0) - (a.sessions ?? 0) || b.enquiries - a.enquiries);
  const camp = campaigns.map((c) => { const [name, source, medium] = c.key.split("|"); return { name, source, medium, sessions: c.sessions, users: c.users, engaged: c.engagedSessions, keyEvents: c.keyEvents }; }).filter((c) => c.name && !/^\(?(not set|direct|none|organic|referral)\)?$/i.test(c.name));
  const campLeads = new Map<string, { enquiries: number; qualified: number; admissions: number }>();
  for (const l of leads) { if (!l.utmCampaign) continue; const x = campLeads.get(l.utmCampaign) ?? { enquiries: 0, qualified: 0, admissions: 0 }; x.enquiries++; if (QUALIFIED.includes(l.status)) x.qualified++; if (l.status === "ADMITTED") x.admissions++; campLeads.set(l.utmCampaign, x); }
  const merged = new Map<string, { name: string; source: string; medium: string; sessions: number; users: number; engaged: number; keyEvents: number; enquiries: number; qualified: number; admissions: number }>();
  for (const c of camp) { const k = c.name.toLowerCase(); const x = merged.get(k); if (x) { x.sessions += c.sessions; x.users += c.users; x.engaged += c.engaged; x.keyEvents += c.keyEvents; } else merged.set(k, { ...c, enquiries: 0, qualified: 0, admissions: 0 }); }
  for (const [k, v] of campLeads) { const x = merged.get(k) ?? { name: k, source: "(from enquiries)", medium: "", sessions: 0, users: 0, engaged: 0, keyEvents: 0, enquiries: 0, qualified: 0, admissions: 0 }; Object.assign(x, v); merged.set(k, x); }
  return { hasGa: channels.length > 0, rows, campaigns: [...merged.values()].sort((a, b) => b.enquiries - a.enquiries || b.sessions - a.sessions), untaggedLeads: leads.filter((l) => !l.utmCampaign).length };
}

// ------------------------------------------------------------------ admin activity (not cached: should be current)
export async function activityData(from: string, to: string) {
  const [logs, users, jobs] = await Promise.all([
    db().auditLog.findMany({ where: { createdAt: { gte: gte(from), lt: lt(to) } }, orderBy: { createdAt: "desc" }, take: 1500 }),
    db().user.findMany({ select: { id: true, email: true, role: true } }),
    db().job.findMany({ where: { createdAt: { gte: gte(from), lt: lt(to) } }, select: { type: true, status: true, createdAt: true, finishedAt: true, attempts: true } }),
  ]);
  const role = new Map(users.flatMap((u) => [[u.id, u.role], [u.email, u.role]] as [string, string][]));
  const n = (f: (a: string) => boolean) => logs.filter((l) => f(l.action)).length;
  const cards = [
    { key: "published", label: "Blogs published", value: n((a) => a === "article.publish") },
    { key: "updated", label: "Pages & articles updated", value: n((a) => ["article.edit", "seo.proposal.apply", "seo.override.revert", "growth.article.restore"].includes(a)) },
    { key: "courses", label: "Courses created", value: null as number | null, note: "Courses are defined in code, so the admin panel records no course creation." },
    { key: "approvals", label: "Content approvals", value: n((a) => a === "article.approve" || a === "article.reject") },
    { key: "seo", label: "SEO changes", value: n((a) => /^(seo\.|optimizer\.|links\.|keywords\.|growth\.(approve|execute|auto_execute|rollback|experiment|refresh))/.test(a)) },
    { key: "technical", label: "Technical fixes & crawls", value: n((a) => a === "audit.crawl" || a === "seo.proposal.apply") },
    { key: "logins", label: "Admin logins", value: n((a) => a === "auth.login") },
    { key: "automation", label: "Automation executions", value: jobs.length, note: `${jobs.filter((j) => j.status === "SUCCEEDED").length} succeeded · ${jobs.filter((j) => j.status === "DEAD").length} failed` },
  ];
  const withRole = (l: (typeof logs)[number]) => ({ at: l.createdAt.toISOString(), email: l.userEmail, role: (l.userId && role.get(l.userId)) || (l.userEmail && role.get(l.userEmail)) || null, action: l.action, entity: l.entity });
  return {
    cards, log: logs.slice(0, 150).map(withRole), logins: logs.filter((l) => l.action === "auth.login").slice(0, 60).map(withRole),
    jobs: Object.entries(jobs.reduce<Record<string, { ok: number; failed: number; other: number }>>((m, j) => { const x = (m[j.type] ??= { ok: 0, failed: 0, other: 0 }); if (j.status === "SUCCEEDED") x.ok++; else if (j.status === "DEAD") x.failed++; else x.other++; return m; }, {})).map(([type, v]) => ({ type, ...v })).sort((a, b) => b.ok + b.failed - (a.ok + a.failed)),
  };
}

// ------------------------------------------------------------------ connection status (never cached)
export async function connectionStatus() {
  const [meta, ints, ga, gsc] = await Promise.all([googleMeta().catch(() => null), db().integration.findMany(), db().ga4Daily.aggregate({ _max: { date: true }, _min: { date: true } }), db().gscDaily.aggregate({ _max: { date: true }, _min: { date: true } })]);
  const i = (k: string) => ints.find((x) => x.key === k);
  return {
    googleConnected: Boolean(meta?.email),
    ga4: { selected: Boolean(meta?.ga4Property), property: meta?.ga4Property ?? null, lastSyncAt: i("ga4")?.lastSyncAt?.toISOString() ?? null, error: i("ga4")?.lastError ?? null, from: ga._min.date?.toISOString().slice(0, 10) ?? null, to: ga._max.date?.toISOString().slice(0, 10) ?? null },
    gsc: { selected: Boolean(meta?.gscSite), site: meta?.gscSite ?? null, lastSyncAt: i("gsc")?.lastSyncAt?.toISOString() ?? null, error: i("gsc")?.lastError ?? null, from: gsc._min.date?.toISOString().slice(0, 10) ?? null, to: gsc._max.date?.toISOString().slice(0, 10) ?? null },
  };
}
export type Connection = Awaited<ReturnType<typeof connectionStatus>>;
export type RangeArgs = Pick<Range, "from" | "to" | "prevFrom" | "prevTo">;
