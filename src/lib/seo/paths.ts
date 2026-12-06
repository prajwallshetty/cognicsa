/**
 * Normalises a URL path from stored or third-party data (Search Console, GA4, enquiry referrers) so that rows for
 * the same page group together: query string, fragment and trailing slash are dropped. Articles drafted while
 * the blog lived at "/learn" are mapped to "/blog".
 */
export function normalizePath(path: string) {
  let p = path.replace(/^https?:\/\/[^/]+/i, "").replace(/[?#].*$/, "");
  p = p.replace(/^\/learn(?=\/|$)/, "/blog");
  return (p || "/").replace(/\/+$/, "") || "/";
}
