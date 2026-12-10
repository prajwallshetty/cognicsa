import "server-only";
import { db } from "@/lib/prisma";
import { inventory } from "./inventory";
import { normalizePath } from "./paths";

/** The service areas the visibility brief names, each with the words that identify it on a page. */
export const SERVICE_TARGETS: { key: string; label: string; terms: string[] }[] = [
  { key: "software", label: "Software Development", terms: ["software development", "software engineering", "custom software"] },
  { key: "webmobile", label: "Web and Mobile App Development", terms: ["web app", "mobile app", "web and mobile", "web development", "mobile application"] },
  { key: "erpcrm", label: "ERP and CRM Development", terms: ["erp", "crm"] },
  { key: "ai", label: "Artificial Intelligence Development", terms: ["artificial intelligence", "ai development"] },
  { key: "ml", label: "Machine Learning", terms: ["machine learning"] },
  { key: "genai", label: "Generative AI", terms: ["generative ai", "genai", "llm"] },
  { key: "agents", label: "AI Agents and Chatbots", terms: ["ai agent", "chatbot"] },
  { key: "automation", label: "AI Automation", terms: ["ai automation", "business process automation", "workflow automation"] },
  { key: "hardware", label: "Hardware Solutions", terms: ["hardware"] },
  { key: "iot", label: "IoT and Embedded Systems", terms: ["iot", "embedded"] },
  { key: "dt", label: "Digital Transformation", terms: ["digital transformation"] },
  { key: "enterprise", label: "Enterprise Solutions", terms: ["enterprise"] },
  { key: "saas", label: "SaaS Product Development", terms: ["saas"] },
  { key: "consulting", label: "Technology Consulting", terms: ["technology consulting", "consulting"] },
  { key: "training", label: "AI and Software Training", terms: ["ai training", "software development training", "software training"] },
  { key: "internships", label: "Industrial Training and Internships", terms: ["internship", "industrial training"] },
];

const has = (hay: string, term: string) => (term.length <= 4 ? new RegExp(`(^|[^a-z0-9])${term}([^a-z0-9]|$)`, "i").test(hay) : hay.toLowerCase().includes(term));
const countOf = (hay: string, term: string) => (term.length <= 4 ? (hay.match(new RegExp(`(^|[^a-z0-9])${term}([^a-z0-9]|$)`, "gi")) ?? []).length : hay.toLowerCase().split(term).length - 1);

export type Coverage = "DEDICATED" | "SECTION" | "NONE";
export type ServiceRow = {
  key: string; label: string; coverage: Coverage;
  primary: { path: string; title: string } | null;
  mentionedOn: string[];
  clicks: number; impressions: number; position: number | null; sessions: number; keyEvents: number;
  auditIssues: { critical: number; high: number; other: number } | null;
  note: string;
};

/**
 * Coverage of each service area by the site's real pages (from the page inventory, no crawling), with Search Console and
 * GA4 performance of the page that covers it. A "dedicated" page has the service named in its path or title; a page that only
 * mentions it is a "section". Nothing here creates pages: new landing pages need verified, distinctive content from the team.
 */
export async function serviceReport(days = 28): Promise<{ rows: ServiceRow[]; hasGsc: boolean; hasGa4: boolean; hasAudit: boolean }> {
  const from = new Date(Date.now() - days * 86_400_000);
  const [pages, gsc, ga, run] = await Promise.all([
    inventory({ live: false }),
    db().$queryRaw<{ page: string; clicks: bigint | number; impressions: bigint | number; pos: number | null }[]>`
      SELECT "page", SUM("clicks") AS clicks, SUM("impressions") AS impressions, SUM("position" * "impressions") / NULLIF(SUM("impressions"), 0) AS pos
      FROM "GscRow" WHERE "date" >= ${from} GROUP BY "page"`,
    db().ga4Page.groupBy({ by: ["page"], where: { date: { gte: from } }, _sum: { sessions: true, keyEvents: true } }),
    db().auditRun.findFirst({ where: { status: "DONE" }, orderBy: { startedAt: "desc" }, select: { id: true } }),
  ]);
  const issues = run ? await db().auditIssue.groupBy({ by: ["url", "severity"], where: { runId: run.id }, _count: true }) : [];
  const g = new Map<string, { clicks: number; impressions: number; w: number }>();
  for (const r of gsc) { const p = normalizePath(r.page); const x = g.get(p) ?? { clicks: 0, impressions: 0, w: 0 }; x.clicks += Number(r.clicks); x.impressions += Number(r.impressions); x.w += Number(r.pos ?? 0) * Number(r.impressions); g.set(p, x); }
  const a = new Map<string, { sessions: number; keyEvents: number }>();
  for (const r of ga) { const p = normalizePath(r.page); const x = a.get(p) ?? { sessions: 0, keyEvents: 0 }; x.sessions += r._sum.sessions ?? 0; x.keyEvents += r._sum.keyEvents ?? 0; a.set(p, x); }
  const content = pages;
  const rows = SERVICE_TARGETS.map((t): ServiceRow => {
    const dedicated = content.filter((p) => t.terms.some((w) => has(`${p.path.replace(/-/g, " ")} ${p.title}`, w)) && p.path !== "/");
    const mentions = content.filter((p) => p.path !== "/" && t.terms.some((w) => has(p.text, w)));
    // The dedicated page that names the service most often is the primary one; a section-only service uses its most relevant page.
    const score = (p: (typeof content)[number]) => t.terms.reduce((n, w) => n + countOf(`${p.title} ${p.description} ${p.text}`, w), 0);
    const pool = dedicated.length ? dedicated : mentions;
    const primary = [...pool].sort((x, y) => score(y) - score(x))[0] ?? null;
    const coverage: Coverage = dedicated.length ? "DEDICATED" : mentions.length ? "SECTION" : "NONE";
    const gp = primary ? g.get(primary.path) : undefined, ap = primary ? a.get(primary.path) : undefined;
    const ix = primary ? issues.filter((i) => normalizePath(i.url) === primary.path) : [];
    const n = (sev: string[]) => ix.filter((i) => sev.includes(i.severity)).reduce((s, i) => s + i._count, 0);
    return {
      key: t.key, label: t.label, coverage,
      primary: primary ? { path: primary.path, title: primary.title } : null,
      mentionedOn: mentions.map((m) => m.path).slice(0, 5),
      clicks: gp?.clicks ?? 0, impressions: gp?.impressions ?? 0, position: gp && gp.impressions ? gp.w / gp.impressions : null,
      sessions: ap?.sessions ?? 0, keyEvents: ap?.keyEvents ?? 0,
      auditIssues: run && primary ? { critical: n(["CRITICAL"]), high: n(["HIGH"]), other: n(["MEDIUM", "LOW"]) } : null,
      note: coverage === "DEDICATED" ? "Has its own page." : coverage === "SECTION" ? "Mentioned inside other pages only. A dedicated page is worth creating only if there is distinct, verified content (scope, process, results) that is not already on those pages." : "No page mentions this service. Add it to the site only if Cognicsa offers it and can describe it accurately.",
    };
  });
  return { rows, hasGsc: gsc.length > 0, hasGa4: ga.length > 0, hasAudit: Boolean(run) };
}
