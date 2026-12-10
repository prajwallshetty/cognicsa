import type { UrlInspection } from "@/generated/prisma/client";

export const GROUPS = [
  { key: "home", label: "Homepage", test: (p: string) => p === "/" },
  { key: "about", label: "About", test: (p: string) => p === "/about" },
  { key: "contact", label: "Contact", test: (p: string) => p === "/contact" },
  { key: "software", label: "Software development", test: (p: string) => p.startsWith("/technologies/software") },
  { key: "ai", label: "AI and automation", test: (p: string) => /^\/technologies\/(artificial-intelligence|industrial-automation)/.test(p) },
  { key: "digital", label: "Digital transformation", test: (p: string) => p.startsWith("/technologies/digital") },
  { key: "hardware", label: "Hardware, IoT and embedded", test: (p: string) => p.startsWith("/technologies/embedded") },
  { key: "internship", label: "Internships", test: (p: string) => /intern/.test(p) },
  { key: "training", label: "Training and Academy", test: (p: string) => p.startsWith("/academy") },
  { key: "blog", label: "Blog", test: (p: string) => p.startsWith("/blog") },
  { key: "other", label: "Other public pages", test: () => true },
] as const;
export type GroupKey = (typeof GROUPS)[number]["key"];
export const groupOf = (path: string) => GROUPS.find((g) => g.test(path))!;

type Inspection = Pick<UrlInspection, "verdict" | "coverageState" | "indexingState" | "robotsTxtState" | "pageFetchState" | "googleCanonical" | "userCanonical" | "sitemaps">;
export type State = "INDEXED" | "NOT_INDEXED" | "NOT_CHECKED";

export type Diagnosis = {
  state: State;
  crawlAllowed: boolean | null;
  indexingAllowed: boolean | null;
  exclusion: string | null;
  actions: string[];
};

const norm = (u: string | null | undefined) => (u ?? "").replace(/\/+$/, "").toLowerCase();

/** Turns one stored Google answer into a plain diagnosis. Only fields Google actually returned are used. */
export function diagnose(r: Inspection | null | undefined): Diagnosis {
  if (!r) return { state: "NOT_CHECKED", crawlAllowed: null, indexingAllowed: null, exclusion: null, actions: ["Not inspected yet. Run the inspection to ask Google."] };
  const cov = r.coverageState ?? "";
  const actions: string[] = [];
  const robotsBlocked = r.robotsTxtState === "DISALLOWED" || r.pageFetchState === "BLOCKED_ROBOTS_TXT";
  const crawlAllowed = r.robotsTxtState ? r.robotsTxtState === "ALLOWED" && r.pageFetchState !== "BLOCKED_ROBOTS_TXT" : null;
  const indexingAllowed = r.indexingState ? r.indexingState === "INDEXING_ALLOWED" : null;
  const indexed = r.verdict === "PASS";

  if (robotsBlocked) actions.push("robots.txt blocks Googlebot from this URL. Check the Disallow rules; do not loosen them without confirming the page should be public.");
  if (r.indexingState && r.indexingState !== "INDEXING_ALLOWED" && r.indexingState !== "INDEXING_STATE_UNSPECIFIED") actions.push(`A ${r.indexingState === "BLOCKED_BY_HTTP_HEADER" ? "noindex X-Robots-Tag header" : r.indexingState === "BLOCKED_BY_ROBOTS_TXT" ? "robots.txt rule" : "noindex meta tag"} stops indexing. Confirm it is intentional before removing it.`);
  const fetchFix: Record<string, string> = {
    NOT_FOUND: "Google got a 404. Restore the page or remove it from the sitemap and internal links.",
    SOFT_404: "Google treats the page as a soft 404 (thin or empty content). Add real content or return a proper status.",
    SERVER_ERROR: "Google got a 5xx error. Check server logs and uptime for the time of the crawl.",
    REDIRECT_ERROR: "Google could not follow the redirect (loop or chain too long). Point links, canonicals and the sitemap at the final URL.",
    ACCESS_DENIED: "Google was refused (401). Make the page public for crawlers.",
    ACCESS_FORBIDDEN: "Google was refused (403). Check firewall, bot protection and Cloudflare rules for Googlebot.",
    BLOCKED_4XX: "Google got a 4xx response. Check the page returns 200 to Googlebot.",
    INTERNAL_CRAWL_ERROR: "Google reported an internal crawl error. Re-inspect later; if it persists check availability.",
    INVALID_URL: "Google considers the URL invalid.",
  };
  if (r.pageFetchState && fetchFix[r.pageFetchState]) actions.push(fetchFix[r.pageFetchState]);
  if (r.googleCanonical && r.userCanonical && norm(r.googleCanonical) !== norm(r.userCanonical)) {
    const host = (u: string) => { try { return new URL(u).host; } catch { return ""; } };
    actions.push(host(r.googleCanonical) !== host(r.userCanonical)
      ? `Google chose a canonical on a different host (${host(r.googleCanonical)}) than the page declares (${host(r.userCanonical)}). Make one host serve the page and redirect the other, and use that host in canonicals, the sitemap and the Search Console property.`
      : "Google chose a different canonical than the page declares. Check for duplicate or near-duplicate pages and redirects.");
  }
  if (/unknown to google/i.test(cov)) actions.push("Google has not discovered this URL. Confirm the sitemap is submitted for this exact host, that the property matches it, then use Request indexing in Search Console (the API cannot do that).");
  else if (/discovered.*not indexed/i.test(cov)) actions.push("Google knows the URL but has not crawled it yet. Add internal links to it and allow time; no content change is needed.");
  else if (/crawled.*not indexed/i.test(cov)) actions.push("Google crawled the page but chose not to index it. Improve unique content value and internal links, then re-inspect.");
  else if (/redirect/i.test(cov)) actions.push("The URL redirects. Link to, and list in the sitemap, only the final URL.");
  const sm = Array.isArray(r.sitemaps) ? (r.sitemaps as string[]) : [];
  if (!indexed && !sm.length && !/unknown to google/i.test(cov)) actions.push("Google reports no sitemap for this URL. Submit the sitemap in Search Console.");
  if (!actions.length && !indexed) actions.push("No specific cause reported. Re-inspect after Google's next crawl.");
  return { state: indexed ? "INDEXED" : "NOT_INDEXED", crawlAllowed, indexingAllowed, exclusion: indexed ? null : cov || r.verdict || "not reported", actions: indexed ? [] : actions };
}


export type HostProbe = { url: string; status: number | null; location: string | null; error?: string };
export type HostProblem = { severity: "CRITICAL" | "HIGH" | "MEDIUM"; message: string; fix: string };

/** Pure reading of the two homepage probes: the declared host must answer 200 and the other host must redirect to it. */
export function hostProblems(base: { origin: string; host: string }, alt: { origin: string; host: string }, canonical: HostProbe, alternate: HostProbe): HostProblem[] {
  const problems: HostProblem[] = [];
  const isRedirect = (s: number | null) => s !== null && s >= 300 && s < 400;
  if (canonical.status === null) problems.push({ severity: "CRITICAL", message: `The declared site address ${base.origin}/ could not be reached (${canonical.error ?? "no response"}).`, fix: "Check DNS, hosting and the NEXT_PUBLIC_SITE_URL setting." });
  else if (isRedirect(canonical.status)) problems.push({ severity: "CRITICAL", message: `${base.origin}/ redirects (${canonical.status}) to ${canonical.location}, but canonicals, the sitemap and robots.txt all declare ${base.origin}. Google is told the canonical URL is one that redirects away.`, fix: `In the hosting platform's domain settings make ${base.host} the primary domain and redirect ${alt.host} to it (or set NEXT_PUBLIC_SITE_URL to the host that answers 200).` });
  else if (canonical.status !== 200) problems.push({ severity: "CRITICAL", message: `${base.origin}/ returned HTTP ${canonical.status}.`, fix: "The homepage must return 200." });
  if (canonical.status === 200 && alternate.status === 200) problems.push({ severity: "HIGH", message: `Both ${base.host} and ${alt.host} return 200 (duplicate site).`, fix: `Redirect ${alt.host} to ${base.host} (301/308).` });
  else if (canonical.status === 200 && alternate.status !== null && !isRedirect(alternate.status)) problems.push({ severity: "MEDIUM", message: `${alt.host} returned ${alternate.status} instead of redirecting to ${base.host}.`, fix: `Redirect ${alt.host} to ${base.host}.` });
  else if (isRedirect(alternate.status) && alternate.location && new URL(alternate.location, alt.origin).host !== base.host && canonical.status === 200) problems.push({ severity: "HIGH", message: `${alt.host} redirects to ${alternate.location}, not to ${base.host}.`, fix: `Point the ${alt.host} redirect at ${base.origin}/.` });
  return problems;
}
