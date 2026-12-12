import "server-only";
import { db } from "@/lib/prisma";
import { asDate, DAY } from "@/lib/analytics/range";
import { toPath } from "@/lib/services/growth/metrics";
import { classifyPillar, type PillarKey } from "./pillars";
import { formatIst } from "./ist-schedule";

const normPath = (p: string) => toPath(p.split("?")[0].split("#")[0]);

export interface ContentRow {
  id: string;
  title: string;
  url: string;
  editUrl: string;
  contentType: "Blog" | "Academy landing page" | "Software & Embedded page" | "Industrial AI page" | "SEO page update";
  pillar: PillarKey;
  targetKeyword: string | null;
  seoScore: number | null;
  wordCount: number | null;
  status: "Published" | "Scheduled" | "Draft" | "Failed" | "Updated";
  publishedAt: string | null;
  publishedAtIst: string;
  updatedAt: string;
  updatedAtIst: string;
  // Real GA4 + GSC + Lead metrics (null when not connected/no data)
  clicks: number | null;
  impressions: number | null;
  ctr: number | null;
  position: number | null;
  views: number | null;
  users: number | null;
  engagementRate: number | null;
  conversions: number;
  trafficGrowth: number | null; // fraction delta vs previous period
  recommendation: string;
  imageUrl: string | null;
}

function estimateWords(intro: string | null | undefined, sections: unknown): number {
  const parts: string[] = [];
  if (intro) parts.push(intro);
  if (Array.isArray(sections)) {
    for (const s of sections) {
      if (s && typeof s === "object") {
        const rec = s as { h?: string; body?: unknown[] };
        if (rec.h) parts.push(rec.h);
        if (Array.isArray(rec.body)) {
          for (const b of rec.body) {
            if (typeof b === "string") parts.push(b);
            else if (b && typeof b === "object" && "list" in b && Array.isArray((b as { list: unknown[] }).list)) {
              parts.push((b as { list: unknown[] }).list.map(String).join(" "));
            }
          }
        }
      }
    }
  }
  return parts.join(" ").split(/\s+/).filter(Boolean).length;
}

function buildRecommendation(r: {
  clicks: number | null;
  impressions: number | null;
  ctr: number | null;
  position: number | null;
  views: number | null;
  engagementRate: number | null;
  trafficGrowth: number | null;
  seoScore: number | null;
  wordCount: number | null;
  status: string;
  hasGsc: boolean;
  hasGa4: boolean;
}): string {
  if (r.status === "Failed") return "Blocked by quality gate. Inspect failure reasons and regenerate with updated facts.";
  if (r.status === "Draft") return "Draft saved. Will be evaluated for autonomous publishing on the next scheduled run.";
  if (r.hasGsc && (r.impressions ?? 0) >= 50 && (r.ctr ?? 0) < 0.02) {
    return "High impressions with low CTR (<2%). Consider sharpening the SEO title and meta description for search intent.";
  }
  if (r.hasGsc && r.position != null && r.position > 10 && r.position <= 20) {
    return "Ranking just off page 1 (pos. 11–20). Strengthen headings, FAQs, and contextual internal links.";
  }
  if (r.trafficGrowth != null && r.trafficGrowth <= -0.2) {
    return "Organic clicks dropped ≥20% vs previous period. Refresh outdated sections and review competing queries.";
  }
  if (r.hasGa4 && (r.engagementRate ?? 1) < 0.35 && (r.views ?? 0) >= 20) {
    return "Receives traffic but has low engagement (<35%). Improve the intro hook, scannability, and CTA relevance.";
  }
  if (r.seoScore != null && r.seoScore < 75) {
    return `SEO quality score is ${r.seoScore}/100. Review metadata, heading structure, and keyword focus.`;
  }
  if (r.wordCount != null && r.wordCount > 0 && r.wordCount < 450) {
    return `Content is concise (${r.wordCount} words). Expand with practical examples and relevant FAQs.`;
  }
  if (!r.hasGsc && !r.hasGa4) {
    return "Connect and sync Search Console & GA4 to unlock data-backed performance recommendations.";
  }
  return "Performing within normal baseline. Continue monitoring impressions, CTR, and conversions.";
}

export async function getPublishingCentreData(from: string, to: string, prevFrom: string, prevTo: string) {
  const fromD = asDate(from);
  const toD = asDate(to);
  const prevFromD = asDate(prevFrom);
  const prevToD = asDate(prevTo);
  const ltTo = new Date(toD.getTime() + DAY);

  const [articles, cmsPages, improvements, gscCur, gscPrev, gaCur, leads] = await Promise.all([
    db().article.findMany({
      orderBy: [{ publishedAt: "desc" }, { updatedAt: "desc" }],
      take: 200,
    }),
    db().cmsPage.findMany({
      orderBy: { updatedAt: "desc" },
      take: 100,
    }),
    db().seoCampaignDraft.findMany({
      where: { contentType: "landing_improvement", approvalStatus: "PUBLISHED" },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    db().$queryRaw<{ page: string; clicks: number; impr: number; pos: number | null }[]>`
      SELECT page, SUM(clicks)::int AS clicks, SUM(impressions)::int AS impr,
             SUM(position * impressions) / NULLIF(SUM(impressions), 0) AS pos
      FROM "GscRow" WHERE date >= ${fromD} AND date <= ${toD} GROUP BY page`.catch(() => []),
    db().$queryRaw<{ page: string; clicks: number }[]>`
      SELECT page, SUM(clicks)::int AS clicks
      FROM "GscRow" WHERE date >= ${prevFromD} AND date <= ${prevToD} GROUP BY page`.catch(() => []),
    db().ga4Page.groupBy({
      by: ["page"],
      where: { date: { gte: fromD, lte: toD } },
      _sum: { views: true, users: true, sessions: true, engagedSessions: true },
    }).catch(() => []),
    db().lead.groupBy({
      by: ["page"],
      where: { createdAt: { gte: fromD, lt: ltTo } },
      _count: true,
    }).catch(() => []),
  ]);

  const hasGsc = gscCur.length > 0;
  const hasGa4 = gaCur.length > 0;

  const gscMap = new Map<string, { clicks: number; impr: number; pos: number | null }>();
  for (const r of gscCur) gscMap.set(normPath(r.page), { clicks: Number(r.clicks), impr: Number(r.impr), pos: r.pos != null ? Number(r.pos) : null });

  const prevClickMap = new Map<string, number>();
  for (const r of gscPrev) prevClickMap.set(normPath(r.page), Number(r.clicks));

  const gaMap = new Map<string, { views: number; users: number; sessions: number; engaged: number }>();
  for (const r of gaCur) {
    const p = normPath(r.page);
    const cur = gaMap.get(p) ?? { views: 0, users: 0, sessions: 0, engaged: 0 };
    cur.views += Number(r._sum.views ?? 0);
    cur.users += Number(r._sum.users ?? 0);
    cur.sessions += Number(r._sum.sessions ?? 0);
    cur.engaged += Number(r._sum.engagedSessions ?? 0);
    gaMap.set(p, cur);
  }

  const leadMap = new Map<string, number>();
  for (const r of leads) {
    if (!r.page) continue;
    const p = normPath(r.page);
    leadMap.set(p, (leadMap.get(p) ?? 0) + r._count);
  }

  const attachMetrics = (path: string) => {
    const g = gscMap.get(path);
    const ga = gaMap.get(path);
    const prev = prevClickMap.get(path) ?? 0;
    const clicks = hasGsc ? (g?.clicks ?? 0) : null;
    const impressions = hasGsc ? (g?.impr ?? 0) : null;
    const ctr = hasGsc && impressions ? (clicks ?? 0) / impressions : null;
    const position = hasGsc ? (g?.pos ?? null) : null;
    const views = hasGa4 ? (ga?.views ?? 0) : null;
    const users = hasGa4 ? (ga?.users ?? 0) : null;
    const engagementRate = hasGa4 && ga && ga.sessions > 0 ? ga.engaged / ga.sessions : null;
    const trafficGrowth = hasGsc && prev > 0 && clicks != null ? (clicks - prev) / prev : null;
    const conversions = leadMap.get(path) ?? 0;
    return { clicks, impressions, ctr, position, views, users, engagementRate, conversions, trafficGrowth };
  };

  const rows: ContentRow[] = [];

  for (const a of articles) {
    const url = `/blog/${a.slug}`;
    const pillar = classifyPillar(`${a.title} ${a.targetKeyword ?? ""}`);
    const status: ContentRow["status"] =
      a.status === "PUBLISHED"
        ? "Published"
        : a.status === "REJECTED"
          ? "Failed"
          : a.scheduledFor
            ? "Scheduled"
            : "Draft";
    const seoScore = (a.qualityReport as { score?: number } | null)?.score ?? null;
    const wordCount = estimateWords(a.intro, a.sections);
    const m = attachMetrics(url);
    rows.push({
      id: `article:${a.id}`,
      title: a.title,
      url,
      editUrl: `/admin/seo/content/${a.id}`,
      contentType: "Blog",
      pillar,
      targetKeyword: a.targetKeyword,
      seoScore,
      wordCount,
      status,
      publishedAt: a.publishedAt?.toISOString() ?? null,
      publishedAtIst: a.publishedAt ? formatIst(a.publishedAt) : "—",
      updatedAt: a.updatedAt.toISOString(),
      updatedAtIst: formatIst(a.updatedAt),
      ...m,
      imageUrl: a.imageUrl,
      recommendation: buildRecommendation({ ...m, seoScore, wordCount, status, hasGsc, hasGa4 }),
    });
  }

  for (const p of cmsPages) {
    const url = `/${p.slug}`;
    const pillar = classifyPillar(p.title, url);
    const contentType: ContentRow["contentType"] =
      pillar === "academy"
        ? "Academy landing page"
        : pillar === "software_embedded"
          ? "Software & Embedded page"
          : "Industrial AI page";
    const status: ContentRow["status"] =
      p.status === "PUBLISHED" ? "Published" : p.status === "SCHEDULED" ? "Scheduled" : "Draft";
    const m = attachMetrics(url);
    rows.push({
      id: `page:${p.id}`,
      title: p.title,
      url,
      editUrl: `/admin/cms/pages/${p.id}`,
      contentType,
      pillar,
      targetKeyword: null,
      seoScore: null,
      wordCount: null,
      status,
      publishedAt: p.publishedAt?.toISOString() ?? null,
      publishedAtIst: p.publishedAt ? formatIst(p.publishedAt) : "—",
      updatedAt: p.updatedAt.toISOString(),
      updatedAtIst: formatIst(p.updatedAt),
      ...m,
      imageUrl: p.ogImage,
      recommendation: buildRecommendation({ ...m, seoScore: null, wordCount: null, status, hasGsc, hasGa4 }),
    });
  }

  for (const imp of improvements) {
    const path = normPath(imp.targetUrl);
    const pillar = (imp.pillar as PillarKey) || classifyPillar("", path);
    const m = attachMetrics(path);
    const field = (imp.auditResult as { field?: string } | null)?.field ?? "SEO meta";
    rows.push({
      id: `imp:${imp.id}`,
      title: `Auto-improved ${field} on ${path}`,
      url: path,
      editUrl: "/admin/seo/optimizer",
      contentType: "SEO page update",
      pillar,
      targetKeyword: imp.targetKeyword,
      seoScore: imp.qualityScore,
      wordCount: null,
      status: "Updated",
      publishedAt: imp.createdAt.toISOString(),
      publishedAtIst: formatIst(imp.createdAt),
      updatedAt: imp.updatedAt.toISOString(),
      updatedAtIst: formatIst(imp.updatedAt),
      ...m,
      imageUrl: null,
      recommendation: buildRecommendation({ ...m, seoScore: imp.qualityScore, wordCount: null, status: "Updated", hasGsc, hasGa4 }),
    });
  }

  // Leaderboards strictly from published articles
  const publishedBlogs = rows.filter((r) => r.contentType === "Blog" && r.status === "Published");
  const top10 = [...publishedBlogs].sort((a, b) => (b.clicks ?? 0) - (a.clicks ?? 0) || (b.views ?? 0) - (a.views ?? 0)).slice(0, 10);
  const gaining = publishedBlogs.filter((r) => r.trafficGrowth != null && r.trafficGrowth > 0).sort((a, b) => (b.trafficGrowth ?? 0) - (a.trafficGrowth ?? 0)).slice(0, 5);
  const losing = publishedBlogs.filter((r) => r.trafficGrowth != null && r.trafficGrowth < 0).sort((a, b) => (a.trafficGrowth ?? 0) - (b.trafficGrowth ?? 0)).slice(0, 5);
  const lowCtr = publishedBlogs.filter((r) => (r.impressions ?? 0) >= 20 && (r.ctr ?? 1) < 0.03).sort((a, b) => (b.impressions ?? 0) - (a.impressions ?? 0)).slice(0, 5);
  const lowEngagement = publishedBlogs.filter((r) => (r.views ?? 0) >= 10 && r.engagementRate != null && r.engagementRate < 0.4).sort((a, b) => (a.engagementRate ?? 0) - (b.engagementRate ?? 0)).slice(0, 5);
  const generatingLeads = publishedBlogs.filter((r) => r.conversions > 0).sort((a, b) => b.conversions - a.conversions).slice(0, 5);

  return {
    rows,
    hasGsc,
    hasGa4,
    leaderboards: { top10, gaining, losing, lowCtr, lowEngagement, generatingLeads },
    counts: {
      total: rows.length,
      published: rows.filter((r) => r.status === "Published").length,
      blogs: rows.filter((r) => r.contentType === "Blog").length,
      landingPages: rows.filter((r) => r.contentType.includes("page") && r.contentType !== "SEO page update").length,
      updated: rows.filter((r) => r.status === "Updated").length,
      failed: rows.filter((r) => r.status === "Failed").length,
    },
  };
}
