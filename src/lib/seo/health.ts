/**
 * Technical health = the share of crawled pages with no CRITICAL or HIGH issue. It exists only when pages were actually crawled:
 * with nothing crawled there is no score (null), never a default. Site-wide issues (robots.txt, sitemap) do not count against pages.
 */
export function technicalHealth(pagesCrawled: number, pageUrls: string[], issues: { severity: string; url: string }[]) {
  if (!pagesCrawled) return null;
  const set = new Set(pageUrls);
  const bad = new Set(issues.filter((i) => (i.severity === "CRITICAL" || i.severity === "HIGH") && set.has(i.url)).map((i) => i.url));
  return { score: Math.round(((pagesCrawled - bad.size) / pagesCrawled) * 100), pagesWithSevereIssues: bad.size, pagesCrawled, basis: "Share of crawled pages with no critical or high issue." };
}
