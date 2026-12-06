import "server-only";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { Range } from "./range";
import { courseData, enquiryData, overviewKpis, seoData, sourceData, trafficData } from "./data";

export const reportKinds = {
  daily_traffic: "Daily traffic report",
  weekly_website: "Weekly website report",
  monthly_seo: "Monthly SEO report",
  course_performance: "Course performance report",
  enquiry: "Enquiry report",
  admission_conversion: "Admission conversion report",
  campaign: "Marketing campaign report",
} as const;
export type ReportKind = keyof typeof reportKinds;
export const isReportKind = (k: string): k is ReportKind => k in reportKinds;

export type Section = { title: string; columns: string[]; rows: (string | number)[][]; note?: string };
export type AnalyticsReport = { kind: ReportKind; title: string; period: string; compared: string; generatedAt: string; sections: Section[]; notes: string[] };

const pct = (v: number | null | undefined, d = 1) => (v == null ? "n/a" : `${(v * 100).toFixed(d)}%`);
const n1 = (v: number | null | undefined, d = 0) => (v == null ? "n/a" : v.toFixed(d));
const NOTE_GA = "GA4 only records visitors who accepted analytics cookies, so visitor figures are lower bounds. Search Console figures are separate and are never added to GA4 sessions.";

export async function buildAnalyticsReport(kind: ReportKind, r: Range): Promise<AnalyticsReport> {
  const a = [r.from, r.to] as const;
  const sections: Section[] = [];
  const notes: string[] = [];
  if (kind === "daily_traffic" || kind === "weekly_website") {
    const [k, t] = await Promise.all([overviewKpis(r.from, r.to, r.prevFrom, r.prevTo), trafficData(...a)]);
    sections.push({ title: "Key figures", columns: ["Metric", "Value", "Previous period", "Change"], rows: k.map((x) => [x.label, x.unavailable ? `unavailable (${x.unavailable})` : x.format === "pct" ? pct(x.value) : n1(x.value), x.format === "pct" ? pct(x.prev) : n1(x.prev), x.change == null ? "n/a" : `${(x.change * 100).toFixed(1)}%`]) });
    if (kind === "daily_traffic") sections.push({ title: "Daily", columns: ["Date", "Sessions", "Users", "Page views"], rows: t.dates.map((d, i) => [d, t.sessions[i], t.users[i], t.views[i]]), note: "Daily users cannot be added up to a unique-visitor total." });
    else sections.push({ title: "Weekly (week starting Monday)", columns: ["Week", "Sessions", "Page views"], rows: t.weekly.map((w) => [w.key, w.sessions, w.views]) });
    sections.push({ title: "Channels", columns: ["Channel", "Sessions"], rows: t.channels.map((c) => [c.key, c.sessions]) }, { title: "Devices", columns: ["Device", "Sessions"], rows: t.devices.map((c) => [c.key, c.sessions]) });
    notes.push(NOTE_GA);
  } else if (kind === "monthly_seo") {
    const s = await seoData(r.from, r.to, r.prevFrom, r.prevTo);
    sections.push({ title: "Search Console summary", columns: ["Metric", "Current", "Previous"], rows: [["Clicks", s.current.clicks, s.previous.clicks], ["Impressions", s.current.impressions, s.previous.impressions], ["CTR", pct(s.current.ctr, 2), pct(s.previous.ctr, 2)], ["Average position", n1(s.current.position, 1), n1(s.previous.position, 1)]] });
    sections.push({ title: "Top queries", columns: ["Query", "Clicks", "Impressions", "CTR", "Position"], rows: s.topQueries.map((q) => [q.query, q.clicks, q.impressions, pct(q.ctr, 2), n1(q.position, 1)]) });
    sections.push({ title: "Top landing pages", columns: ["Page", "Clicks", "Impressions", "CTR", "Position"], rows: s.topPages.map((q) => [q.path, q.clicks, q.impressions, pct(q.ctr, 2), n1(q.position, 1)]) });
    sections.push({ title: "Rising queries", columns: ["Query", "Clicks", "Previous clicks"], rows: s.rising.map((q) => [q.query, q.clicks, q.prevClicks]) }, { title: "Declining queries", columns: ["Query", "Clicks", "Previous clicks"], rows: s.declining.map((q) => [q.query, q.clicks, q.prevClicks]) });
    sections.push({ title: "High impressions, low CTR", columns: ["Query", "Impressions", "CTR", "Position"], rows: s.lowCtr.map((q) => [q.query, q.impressions, pct(q.ctr, 2), n1(q.position, 1)]), note: "Rule: position ≤ 10, ≥ 100 impressions, CTR under half the site's top-10 average." });
    if (!s.hasGsc) notes.push("No Search Console data exists for this period (Search Console lags about three days).");
    notes.push("All figures in this report come from Google Search Console only.");
  } else if (kind === "course_performance") {
    const c = await courseData(...a);
    sections.push({ title: "Courses and workshops in the CMS", columns: ["Name", "Page views", "Sessions", "Organic sessions", "Enquiries", "Registrations", "Admissions", "Enquiries per session"], rows: c.rows.map((x) => [x.name, x.views, x.sessions, x.organicSessions, x.enquiries, x.registrations, x.admissions, pct(x.conversion, 2)]), note: `${c.unattributed} enquiries in the period are not tied to a specific course.` });
    notes.push(NOTE_GA);
  } else if (kind === "enquiry" || kind === "admission_conversion") {
    const e = await enquiryData(...a);
    sections.push({ title: "Counts", columns: ["Measure", "Value"], rows: [["Total submissions", e.total], ["Unique enquirers", e.unique], ["Repeat submissions", e.repeats], ["Admissions form", e.byKind.admissions], ["Counselling requests", e.byKind.counselling], ["Workshop enquiries", e.byKind.workshop], ["WhatsApp clicks (GA4)", e.whatsappClicks ?? "n/a"], ["Enquiry-to-admission rate", pct(e.admissionRate)]] });
    sections.push({ title: "Funnel", columns: ["Stage", "Count", "Source"], rows: e.funnel.map((f) => [f.label, f.value ?? "n/a", f.source]) });
    sections.push({ title: "By course", columns: ["Course", "Enquiries", "Counselling+", "Registrations", "Admissions"], rows: e.byCourse.map((x) => [x.key, x.enquiries, x.qualified, x.registrations, x.admissions]) }, { title: "By channel", columns: ["Channel", "Enquiries", "Counselling+", "Registrations", "Admissions"], rows: e.byChannel.map((x) => [x.key, x.enquiries, x.qualified, x.registrations, x.admissions]) });
    notes.push("Counting method: every form submission is one submission; unique enquirers merge submissions sharing a phone number or e-mail (matched by a keyed hash). Stage counts after enquiry depend on staff updating the status.");
  } else {
    const s = await sourceData(...a);
    sections.push({ title: "Channels", columns: ["Channel", "Sessions", "Enquiries", "Counselling+", "Admissions", "Enquiries per session"], rows: s.rows.map((x) => [x.key, x.sessions ?? "n/a", x.enquiries, x.qualified, x.admissions, pct(x.conversion, 2)]) });
    sections.push({ title: "UTM campaigns", columns: ["Campaign", "Source", "Medium", "Sessions", "Enquiries", "Counselling+", "Admissions"], rows: s.campaigns.map((x) => [x.name, x.source, x.medium, x.sessions, x.enquiries, x.qualified, x.admissions]), note: `${s.untaggedLeads} enquiries had no campaign tag.` });
    notes.push(NOTE_GA);
  }
  return { kind, title: reportKinds[kind], period: `${r.from} to ${r.to}`, compared: `${r.prevFrom} to ${r.prevTo}`, generatedAt: new Date().toISOString(), sections, notes };
}

const csvCell = (v: string | number) => { const s = String(v); const safe = /^[=+\-@\t\r]/.test(s) && Number.isNaN(Number(s)) ? `'${s}` : s; return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe; };
export function analyticsCsv(r: AnalyticsReport): string {
  const out = [`${csvCell(r.title)}`, `Period,${r.period}`, `Compared with,${r.compared}`, `Generated,${r.generatedAt}`, ""];
  for (const s of r.sections) { out.push(csvCell(s.title), s.columns.map(csvCell).join(",")); for (const row of s.rows) out.push(row.map(csvCell).join(",")); if (s.note) out.push(csvCell(`Note: ${s.note}`)); out.push(""); }
  for (const n of r.notes) out.push(csvCell(`Note: ${n}`));
  return out.join("\n") + "\n";
}

const clean = (s: string | number) => String(s).replace(/[^\x20-\x7E]/g, (c) => ({ "÷": "/", "≤": "<=", "≥": ">=", "·": "-", "–": "-", "—": "-", "’": "'", "“": '"', "”": '"', "…": "..." } as Record<string, string>)[c] ?? "?");
export async function analyticsPdf(r: AnalyticsReport): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const W = 842, H = 595, M = 40, navy = rgb(0.04, 0.1, 0.25);
  let page = pdf.addPage([W, H]), y = H - M;
  const need = (h: number) => { if (y - h < M) { page = pdf.addPage([W, H]); y = H - M; } };
  const fit = (t: string, size: number, width: number, f = font) => { let s = clean(t); while (s.length > 1 && f.widthOfTextAtSize(s, size) > width) s = s.slice(0, -2); return s === clean(t) ? s : `${s}.`; };
  const line = (t: string, size = 9, f = font, color = rgb(0.2, 0.2, 0.25)) => {
    const words = clean(t).split(" "); let cur = "";
    for (const w of words) { const next = cur ? `${cur} ${w}` : w; if (f.widthOfTextAtSize(next, size) > W - 2 * M) { need(size + 3); page.drawText(cur, { x: M, y: y - size, size, font: f, color }); y -= size + 3; cur = w; } else cur = next; }
    if (cur) { need(size + 3); page.drawText(cur, { x: M, y: y - size, size, font: f, color }); y -= size + 3; }
  };
  line("Cognicsa Academy", 10, bold, rgb(0.14, 0.3, 0.85)); line(r.title, 20, bold, navy); y -= 2;
  line(`Period: ${r.period}   |   Compared with: ${r.compared}   |   Generated: ${r.generatedAt.slice(0, 16).replace("T", " ")} UTC`, 9); y -= 8;
  for (const s of r.sections) {
    need(60); line(s.title, 12, bold, navy); y -= 2;
    const cols = s.columns.length, cw = (W - 2 * M) / cols;
    need(16); page.drawRectangle({ x: M, y: y - 14, width: W - 2 * M, height: 14, color: rgb(0.93, 0.95, 1) });
    s.columns.forEach((c, i) => page.drawText(fit(c, 8, cw - 6, bold), { x: M + i * cw + 3, y: y - 10, size: 8, font: bold, color: navy })); y -= 16;
    if (!s.rows.length) { line("No data for this period.", 9); }
    for (const row of s.rows) { need(14); row.forEach((c, i) => page.drawText(fit(String(c), 8, cw - 6), { x: M + i * cw + 3, y: y - 9, size: 8, font, color: rgb(0.15, 0.15, 0.2) })); y -= 13; }
    if (s.note) line(s.note, 8, font, rgb(0.4, 0.4, 0.45)); y -= 8;
  }
  for (const n of r.notes) line(`Note: ${n}`, 8, font, rgb(0.4, 0.4, 0.45));
  return pdf.save();
}
