import "server-only";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { db } from "@/lib/db";
import { basePath, site } from "@/lib/site";
import { allPosts } from "@/lib/content/blog";

export type ReportData = {
  generatedAt: string;
  period: { from: string; to: string };
  sources: { searchConsole: boolean; ga4: boolean; audit: boolean };
  organic: null | { clicks: number; impressions: number; ctr: number; position: number; previous: { clicks: number; impressions: number } | null };
  ga4: null | { sessions: number; organicSessions: number; keyEvents: number };
  keywords: { query: string; clicks: number; impressions: number; position: number }[];
  landingPages: { page: string; clicks: number; impressions: number; position: number }[];
  content: { title: string; path: string; published: string; clicks: number | null; impressions: number | null }[];
  technical: { severity: string; code: string; url: string; message: string; recommendation: string }[];
  opportunities: { term: string; cluster: string | null; volume: number | null; difficulty: number | null }[];
  conversions: { available: boolean; note: string; keyEvents: number | null };
  nextActions: string[];
};

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

export async function buildReport(from: Date, to: Date): Promise<ReportData> {
  const span = to.getTime() - from.getTime();
  const pFrom = new Date(from.getTime() - span), pTo = new Date(from.getTime() - 1);
  const [daily, prevDaily, kw, pages, ga, issuesRun, opps, posts, declining, pendingFixes] = await Promise.all([
    db().gscDaily.findMany({ where: { date: { gte: from, lte: to } } }),
    db().gscDaily.findMany({ where: { date: { gte: pFrom, lte: pTo } } }),
    db().gscRow.groupBy({ by: ["query"], where: { date: { gte: from, lte: to } }, _sum: { clicks: true, impressions: true }, _avg: { position: true }, orderBy: { _sum: { clicks: "desc" } }, take: 25 }),
    db().gscRow.groupBy({ by: ["page"], where: { date: { gte: from, lte: to } }, _sum: { clicks: true, impressions: true }, _avg: { position: true }, orderBy: { _sum: { clicks: "desc" } }, take: 25 }),
    db().ga4Daily.findMany({ where: { date: { gte: from, lte: to } } }),
    db().auditRun.findFirst({ where: { status: "DONE" }, orderBy: { startedAt: "desc" }, include: { issues: true } }),
    db().keyword.findMany({ where: { status: "NEW" }, orderBy: [{ volume: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }], take: 20 }),
    allPosts(),
    db().setting.findUnique({ where: { key: "declining" } }),
    db().seoProposal.count({ where: { status: "PENDING" } }),
  ]);
  const clicks = sum(daily.map((d) => d.clicks)), impressions = sum(daily.map((d) => d.impressions));
  const pageMap = new Map(pages.map((p) => [p.page, p]));
  const sevOrder = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 } as Record<string, number>;
  const technical = (issuesRun?.issues ?? []).sort((a, b) => sevOrder[a.severity] - sevOrder[b.severity]).slice(0, 60).map((i) => ({ severity: i.severity, code: i.code, url: i.url, message: i.message, recommendation: i.recommendation }));
  const gaSessions = sum(ga.map((d) => d.sessions));

  const actions: string[] = [];
  const crit = (issuesRun?.issues ?? []).filter((i) => i.severity === "CRITICAL" || i.severity === "HIGH").length;
  if (!daily.length) actions.push("Connect Google Search Console to see organic performance.");
  if (!issuesRun) actions.push("Run a site crawl to identify technical SEO issues.");
  else if (crit) actions.push(`Fix ${crit} critical/high technical issues from the latest crawl.`);
  if (pendingFixes) actions.push(`Review ${pendingFixes} pending title/description fix proposals.`);
  const dec = (declining?.value as { page: string }[] | undefined) ?? [];
  if (dec.length) actions.push(`Refresh ${dec.length} declining page(s): ${dec.slice(0, 3).map((d) => d.page).join(", ")}.`);
  if (opps.length) actions.push(`Plan content for ${opps.length} untargeted keyword opportunities.`);
  if (daily.length && prevDaily.length && clicks < sum(prevDaily.map((d) => d.clicks))) actions.push("Organic clicks fell versus the previous period — review declining queries and pages.");
  if (!actions.length) actions.push("No urgent actions detected. Continue publishing reviewed content and monitor trends.");

  return {
    generatedAt: new Date().toISOString(),
    period: { from: from.toISOString().slice(0, 10), to: to.toISOString().slice(0, 10) },
    sources: { searchConsole: daily.length > 0, ga4: ga.length > 0, audit: Boolean(issuesRun) },
    organic: daily.length ? { clicks, impressions, ctr: impressions ? clicks / impressions : 0, position: sum(daily.map((d) => d.position * d.impressions)) / Math.max(1, impressions), previous: prevDaily.length ? { clicks: sum(prevDaily.map((d) => d.clicks)), impressions: sum(prevDaily.map((d) => d.impressions)) } : null } : null,
    ga4: ga.length ? { sessions: gaSessions, organicSessions: sum(ga.map((d) => d.organicSessions)), keyEvents: sum(ga.map((d) => d.keyEvents)) } : null,
    keywords: kw.map((k) => ({ query: k.query, clicks: k._sum.clicks ?? 0, impressions: k._sum.impressions ?? 0, position: k._avg.position ?? 0 })),
    landingPages: pages.map((p) => ({ page: p.page, clicks: p._sum.clicks ?? 0, impressions: p._sum.impressions ?? 0, position: p._avg.position ?? 0 })),
    content: posts.map((p) => {
      const url = `${site.url}${basePath}/learn/${p.slug}`;
      const m = pageMap.get(url);
      return { title: p.title, path: `/learn/${p.slug}`, published: p.published, clicks: daily.length ? (m?._sum.clicks ?? 0) : null, impressions: daily.length ? (m?._sum.impressions ?? 0) : null };
    }),
    technical,
    opportunities: opps.map((o) => ({ term: o.term, cluster: o.cluster, volume: o.volume, difficulty: o.difficulty })),
    conversions: ga.length
      ? { available: true, note: "GA4 key events (configure form submissions and WhatsApp clicks as key events in GA4/GTM).", keyEvents: sum(ga.map((d) => d.keyEvents)) }
      : { available: false, note: "GA4 is not connected, so enquiry and conversion performance is unavailable.", keyEvents: null },
    nextActions: actions,
  };
}

const csvCell = (v: unknown) => {
  const s = v == null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const row = (...c: unknown[]) => c.map(csvCell).join(",");

export function reportCsv(r: ReportData): string {
  const L: string[] = [];
  L.push(row("Cognicsa Academy SEO report"), row("Period", r.period.from, r.period.to), row("Generated", r.generatedAt), "");
  L.push(row("ORGANIC SEARCH"));
  if (r.organic) L.push(row("Clicks", "Impressions", "CTR", "Avg position"), row(r.organic.clicks, r.organic.impressions, r.organic.ctr.toFixed(4), r.organic.position.toFixed(1)));
  else L.push(row("Search Console not connected — no data"));
  L.push("", row("KEYWORDS"), row("Query", "Clicks", "Impressions", "Avg position"), ...r.keywords.map((k) => row(k.query, k.clicks, k.impressions, k.position.toFixed(1))));
  L.push("", row("LANDING PAGES"), row("Page", "Clicks", "Impressions", "Avg position"), ...r.landingPages.map((k) => row(k.page, k.clicks, k.impressions, k.position.toFixed(1))));
  L.push("", row("PUBLISHED CONTENT"), row("Title", "Path", "Published", "Clicks", "Impressions"), ...r.content.map((c) => row(c.title, c.path, c.published, c.clicks ?? "n/a", c.impressions ?? "n/a")));
  L.push("", row("TECHNICAL ISSUES"), row("Severity", "Code", "URL", "Issue", "Recommendation"), ...r.technical.map((t) => row(t.severity, t.code, t.url, t.message, t.recommendation)));
  L.push("", row("KEYWORD OPPORTUNITIES"), row("Keyword", "Cluster", "Volume (provider)", "Difficulty (provider)"), ...r.opportunities.map((o) => row(o.term, o.cluster, o.volume ?? "not available", o.difficulty ?? "not available")));
  L.push("", row("CONVERSIONS"), row(r.conversions.note, r.conversions.keyEvents ?? "n/a"));
  L.push("", row("RECOMMENDED NEXT ACTIONS"), ...r.nextActions.map((a) => row(a)));
  return L.join("\n");
}

export async function reportPdf(r: ReportData): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const W = 595, H = 842, M = 48;
  let page = pdf.addPage([W, H]), y = H - M;
  const clean = (s: string) => s.replace(/[^\x20-\x7E]/g, " ");
  const need = (h: number) => { if (y - h < M) { page = pdf.addPage([W, H]); y = H - M; } };
  const text = (s: string, o: { size?: number; b?: boolean; color?: [number, number, number]; indent?: number } = {}) => {
    const size = o.size ?? 10, f = o.b ? bold : font, max = W - 2 * M - (o.indent ?? 0);
    const words = clean(s).split(" ");
    let line = "";
    const lines: string[] = [];
    for (const w of words) { const t = line ? `${line} ${w}` : w; if (f.widthOfTextAtSize(t, size) > max && line) { lines.push(line); line = w; } else line = t; }
    lines.push(line);
    for (const l of lines) { need(size + 4); page.drawText(l, { x: M + (o.indent ?? 0), y: y - size, size, font: f, color: rgb(...(o.color ?? [0.09, 0.13, 0.22])) }); y -= size + 4; }
  };
  const h = (s: string) => { y -= 10; need(30); text(s, { size: 13, b: true, color: [0.14, 0.3, 0.85] }); };
  text("Cognicsa Academy — SEO report", { size: 20, b: true });
  text(`${r.period.from} to ${r.period.to}  ·  generated ${r.generatedAt.slice(0, 10)}`, { color: [0.4, 0.45, 0.52] });
  h("Organic search");
  if (r.organic) { text(`Clicks ${r.organic.clicks}  ·  Impressions ${r.organic.impressions}  ·  CTR ${(r.organic.ctr * 100).toFixed(2)}%  ·  Avg position ${r.organic.position.toFixed(1)}`); if (r.organic.previous) text(`Previous period: ${r.organic.previous.clicks} clicks, ${r.organic.previous.impressions} impressions`, { color: [0.4, 0.45, 0.52] }); }
  else text("Search Console is not connected, so no organic data is shown.");
  h("Top keywords");
  if (r.keywords.length) r.keywords.slice(0, 15).forEach((k) => text(`${k.query} — ${k.clicks} clicks, ${k.impressions} impr, pos ${k.position.toFixed(1)}`, { indent: 8 })); else text("No keyword data.");
  h("Top landing pages");
  if (r.landingPages.length) r.landingPages.slice(0, 15).forEach((k) => text(`${k.page.replace(site.url, "")} — ${k.clicks} clicks, ${k.impressions} impr`, { indent: 8 })); else text("No landing page data.");
  h("Published content");
  r.content.slice(0, 30).forEach((c) => text(`${c.title} (${c.published})${c.clicks == null ? "" : ` — ${c.clicks} clicks`}`, { indent: 8 }));
  h("Technical SEO issues");
  if (r.technical.length) r.technical.slice(0, 25).forEach((t) => { text(`[${t.severity}] ${t.message}`, { indent: 8 }); text(`${t.url.replace(site.url, "")} — Fix: ${t.recommendation}`, { indent: 16, color: [0.4, 0.45, 0.52], size: 9 }); }); else text(r.sources.audit ? "No issues in the latest crawl." : "No crawl has been run.");
  h("Keyword opportunities");
  if (r.opportunities.length) r.opportunities.forEach((o) => text(`${o.term}${o.volume != null ? ` — volume ${o.volume}` : ""}${o.difficulty != null ? `, difficulty ${o.difficulty}` : ""}`, { indent: 8 })); else text("No open opportunities.");
  h("Enquiries and conversions");
  text(r.conversions.note + (r.conversions.keyEvents != null ? ` Key events in period: ${r.conversions.keyEvents}.` : ""));
  h("Recommended next actions");
  r.nextActions.forEach((a, i) => text(`${i + 1}. ${a}`, { indent: 8 }));
  return pdf.save();
}
