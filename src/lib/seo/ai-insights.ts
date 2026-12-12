import "server-only";
import { db } from "@/lib/prisma";
import { llmJson } from "@/lib/integrations/ai/run";
import { asDate, DAY } from "@/lib/analytics/range";
import { classifyPillar } from "./pillars";
import { normalizePath } from "./paths";

export interface SeoInsightItem {
  title: string;
  category: "traffic" | "opportunity" | "optimisation" | "content" | "leads" | "next_run";
  detail: string;
  evidence: string;
}

export interface SeoInsightsReport {
  source: "llm" | "data-rules";
  providerLabel: string;
  period: string;
  generatedAt: string;
  insights: SeoInsightItem[];
}

/**
 * Generates grounded SEO insights from REAL stored GA4, Search Console, Lead, and CMS records.
 * Never fabricates rankings or analytics metrics. Uses the connected LLM when available; otherwise
 * falls back to deterministic insights computed directly from real DB data.
 */
export async function generateSeoInsights(from: string, to: string, useLlm = false): Promise<SeoInsightsReport> {
  const fromD = asDate(from);
  const toD = asDate(to);
  const ltTo = new Date(toD.getTime() + DAY);

  const [gscDaily, gscPages, gscQueries, ga4Daily, leads, articles, auditIssues] = await Promise.all([
    db().gscDaily.aggregate({ where: { date: { gte: fromD, lte: toD } }, _sum: { clicks: true, impressions: true }, _count: true }),
    db().gscRow.groupBy({ by: ["page"], where: { date: { gte: fromD, lte: toD } }, _sum: { clicks: true, impressions: true }, _avg: { position: true }, orderBy: { _sum: { impressions: "desc" } }, take: 15 }),
    db().gscRow.groupBy({ by: ["query"], where: { date: { gte: fromD, lte: toD } }, _sum: { clicks: true, impressions: true }, _avg: { position: true }, orderBy: { _sum: { impressions: "desc" } }, take: 15 }),
    db().ga4Daily.aggregate({ where: { date: { gte: fromD, lte: toD } }, _sum: { sessions: true, users: true, organicSessions: true, keyEvents: true }, _count: true }),
    db().lead.groupBy({ by: ["page", "channel"], where: { createdAt: { gte: fromD, lt: ltTo } }, _count: true }),
    db().article.count({ where: { status: "PUBLISHED" } }),
    db().auditIssue.count({ where: { severity: { in: ["CRITICAL", "HIGH"] } } }).catch(() => 0),
  ]);

  const clicks = gscDaily._sum.clicks ?? 0;
  const impr = gscDaily._sum.impressions ?? 0;
  const organicSessions = ga4Daily._sum.organicSessions ?? 0;
  const organicLeads = leads.filter((l) => l.channel === "organic").reduce((s, l) => s + l._count, 0);

  // Pillar click breakdown from real GSC rows
  const pillarImpr: Record<string, number> = { academy: 0, software_embedded: 0, industrial_ai: 0 };
  for (const r of gscPages) {
    const p = classifyPillar("", normalizePath(r.page));
    pillarImpr[p] = (pillarImpr[p] ?? 0) + (r._sum.impressions ?? 0);
  }
  const topPillar = Object.entries(pillarImpr).sort((a, b) => b[1] - a[1])[0];

  const deterministic: SeoInsightItem[] = [
    {
      title: gscDaily._count ? `Leading pillar by search impressions: ${topPillar?.[0]?.replace("_", " & ") ?? "academy"}` : "Search Console data not synced yet",
      category: "traffic",
      detail: gscDaily._count
        ? `Recorded ${clicks.toLocaleString("en-IN")} clicks and ${impr.toLocaleString("en-IN")} impressions across ${gscPages.length} top pages in this period.`
        : "Connect and sync Google Search Console to measure which business pillar drives the most organic visibility.",
      evidence: gscDaily._count ? `${gscDaily._count} synced GSC day(s)` : "No GSC rows in selected period",
    },
    {
      title: ga4Daily._count ? `${organicSessions.toLocaleString("en-IN")} organic sessions & ${organicLeads} organic enquiries` : "GA4 traffic data not synced yet",
      category: "leads",
      detail: ga4Daily._count
        ? `GA4 recorded ${(ga4Daily._sum.sessions ?? 0).toLocaleString("en-IN")} total sessions and ${(ga4Daily._sum.keyEvents ?? 0).toLocaleString("en-IN")} key events.`
        : "Connect and sync GA4 to correlate organic traffic with enquiries and conversions.",
      evidence: ga4Daily._count ? `${ga4Daily._count} synced GA4 day(s)` : "No GA4 rows in selected period",
    },
    {
      title: auditIssues > 0 ? `${auditIssues} high/critical technical SEO issue(s) need attention` : "Technical baseline clean or awaiting crawl",
      category: "optimisation",
      detail: auditIssues > 0
        ? "Prioritise fixing critical/high crawl issues on the next autonomous run before expanding new page volume."
        : "No open high/critical audit issues recorded in the database.",
      evidence: `${auditIssues} issue(s) logged`,
    },
    {
      title: `${articles} published blog article(s) supporting internal links`,
      category: "next_run",
      detail: "Next 09:00 AM / 09:00 PM IST run should prioritise Cognicsa Academy (AI Finishing School in Bangalore), followed by Software & Embedded and Industrial AI.",
      evidence: `60% Academy / 25% Software & Embedded / 15% Industrial AI`,
    },
  ];

  // Add real low-CTR opportunity if GSC exists
  const lowCtrQuery = gscQueries.find((q) => (q._sum.impressions ?? 0) >= 20 && (q._sum.clicks ?? 0) / Math.max(1, q._sum.impressions ?? 1) < 0.03);
  if (lowCtrQuery) {
    deterministic.push({
      title: `CTR opportunity: "${lowCtrQuery.query}"`,
      category: "opportunity",
      detail: `Received ${lowCtrQuery._sum.impressions ?? 0} impressions with ${lowCtrQuery._sum.clicks ?? 0} clicks (avg pos. ${(lowCtrQuery._avg.position ?? 0).toFixed(1)}). Improving title/meta description could capture more clicks.`,
      evidence: "Measured Search Console query data",
    });
  }

  if (useLlm) {
    try {
      const payload = {
        period: `${from} to ${to}`,
        gsc: { clicks, impressions: impr, topPages: gscPages.slice(0, 8), topQueries: gscQueries.slice(0, 10) },
        ga4: { sessions: ga4Daily._sum.sessions ?? 0, organicSessions, keyEvents: ga4Daily._sum.keyEvents ?? 0 },
        organicLeads,
        publishedArticles: articles,
        highCriticalAuditIssues: auditIssues,
      };
      const aiRes = await llmJson<{ insights: SeoInsightItem[] }>(
        "audit",
        `Analyse ONLY the measured Cognicsa SEO data below. Never invent numbers, rankings, or guarantees.
Provide 4–6 concise, actionable insights covering pillar traffic, optimisation priorities, missing opportunities, and what the next 09:00 IST autonomous run should prioritise.
Data: ${JSON.stringify(payload)}
Return JSON: {"insights":[{"title":"...","category":"traffic|opportunity|optimisation|content|leads|next_run","detail":"...","evidence":"exact figure from data"}]}`,
        { purpose: "seo_insights" },
      );
      if (Array.isArray(aiRes?.insights) && aiRes.insights.length > 0) {
        return {
          source: "llm",
          providerLabel: "Connected LLM (grounded on measured data)",
          period: `${from} → ${to}`,
          generatedAt: new Date().toISOString(),
          insights: aiRes.insights.slice(0, 6),
        };
      }
    } catch {
      // Gracefully fall back to deterministic measured insights
    }
  }

  return {
    source: "data-rules",
    providerLabel: "Measured database analysis",
    period: `${from} → ${to}`,
    generatedAt: new Date().toISOString(),
    insights: deterministic,
  };
}
