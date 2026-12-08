import "server-only";
import * as cheerio from "cheerio";
import { db } from "@/lib/prisma";
import { llmJson, AiNotConfigured } from "@/lib/integrations/ai/run";
import { site } from "@/lib/site";
import { inventory } from "./inventory";
import { technicalHealth } from "./health";

type Sev = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
type Issue = { code: string; severity: Sev; url: string; message: string; recommendation: string; details?: object };

/** Where to crawl. Defaults to the live canonical site; set AUDIT_BASE_URL to audit a staging/preview deployment. */
export const auditBase = () => (process.env.AUDIT_BASE_URL || `${site.url}`).replace(/\/$/, "");
const origin = (u: string) => new URL(u).origin;

type Page = {
  url: string; status: number; ms: number; chain: string[]; title: string; description: string; h1: number; canonical: string | null;
  robots: string; xRobots: string; imgsNoAlt: number; ld: unknown[]; ldInvalid: number; links: string[]; words: number; html: boolean;
  viewport: boolean; mixed: string[]; headingSkips: string[]; imgSrcs: string[]; pagination: string[]; loop: boolean;
};

async function fetchPage(url: string): Promise<Page> {
  const chain: string[] = [];
  let cur = url, res: Response | null = null, loop = false;
  const t0 = Date.now();
  for (let i = 0; i < 8; i++) {
    res = await fetch(cur, { redirect: "manual", headers: { "User-Agent": "CognicsaSeoAudit/1.0" }, signal: AbortSignal.timeout(30_000) });
    const loc = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && loc) {
      chain.push(cur);
      cur = new URL(loc, cur).toString();
      if (chain.includes(cur)) { loop = true; break; }
      continue;
    }
    break;
  }
  const ms = Date.now() - t0;
  const ct = res!.headers.get("content-type") ?? "";
  const base: Page = { url: cur, status: res!.status, ms, chain, title: "", description: "", h1: 0, canonical: null, robots: "", xRobots: res!.headers.get("x-robots-tag") ?? "", imgsNoAlt: 0, viewport: false, mixed: [], headingSkips: [], imgSrcs: [], pagination: [], loop, ld: [], ldInvalid: 0, links: [], words: 0, html: ct.includes("text/html") };
  if (!base.html || res!.status >= 300) return base;
  const $ = cheerio.load(await res!.text());
  base.title = $("title").first().text().trim();
  base.description = $('meta[name="description"]').attr("content")?.trim() ?? "";
  base.h1 = $("h1").length;
  base.canonical = $('link[rel="canonical"]').attr("href") ?? null;
  base.robots = $('meta[name="robots"]').attr("content") ?? "";
  base.imgsNoAlt = $("img").toArray().filter((e) => $(e).attr("alt") === undefined).length;
  $('script[type="application/ld+json"]').each((_, e) => {
    try {
      const j = JSON.parse($(e).text());
      base.ld.push(...(Array.isArray(j) ? j : [j]));
    } catch {
      base.ldInvalid++;
    }
  });
  $("a[href]").each((_, e) => { base.links.push($(e).attr("href")!); });
  base.viewport = $('meta[name="viewport"]').length > 0;
  if (cur.startsWith("https:")) {
    const sub = [...$("img[src],script[src],iframe[src],source[src],video[src],audio[src]").toArray().map((e) => $(e).attr("src")!), ...$('link[rel~="stylesheet"][href]').toArray().map((e) => $(e).attr("href")!)];
    base.mixed = [...new Set(sub.filter((u) => /^http:\/\//i.test(u)))];
  }
  let prev = 0;
  $("h1,h2,h3,h4,h5,h6").each((_, e) => {
    const lvl = Number((e as { tagName: string }).tagName.slice(1));
    if (prev && lvl > prev + 1) base.headingSkips.push(`h${prev} → h${lvl}`);
    prev = lvl;
  });
  base.imgSrcs = [...new Set($("img[src]").toArray().map((e) => $(e).attr("src")!).filter((u) => !u.startsWith("data:")))];
  $('link[rel="next"][href],link[rel="prev"][href]').each((_, e) => { base.pagination.push($(e).attr("href")!); });
  base.words = $("main").text().split(/\s+/).filter(Boolean).length;
  return base;
}

async function sitemapUrls(base: string, issues: Issue[]) {
  const u = `${base}/sitemap.xml`;
  try {
    const r = await fetch(u, { signal: AbortSignal.timeout(20_000) });
    if (!r.ok) {
      issues.push({ code: "SITEMAP_MISSING", severity: "HIGH", url: u, message: `sitemap.xml returned ${r.status}.`, recommendation: "Serve a valid XML sitemap and submit it in Search Console." });
      return [];
    }
    const xml = await r.text();
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    if (!locs.length) issues.push({ code: "SITEMAP_EMPTY", severity: "HIGH", url: u, message: "The sitemap contains no URLs.", recommendation: "Ensure the sitemap lists all indexable pages." });
    return locs;
  } catch (e) {
    issues.push({ code: "SITEMAP_UNREACHABLE", severity: "HIGH", url: u, message: `sitemap.xml could not be fetched: ${e instanceof Error ? e.message : e}`, recommendation: "Check the sitemap route and hosting." });
    return [];
  }
}

async function checkRobots(issues: Issue[]) {
  const u = process.env.AUDIT_ROBOTS_URL ?? `${site.url}/robots.txt`;
  try {
    const r = await fetch(u, { signal: AbortSignal.timeout(20_000) });
    if (!r.ok) {
      issues.push({ code: "ROBOTS_MISSING", severity: "MEDIUM", url: u, message: `robots.txt returned ${r.status} at the site origin. Crawlers only read robots.txt from the domain root.`, recommendation: `Serve /robots.txt on ${site.url} that allows ${"/"}, disallows /admin and references ${site.url}/sitemap.xml.` });
      return;
    }
    const t = await r.text();
    if (/^\s*disallow:\s*\/\s*$/im.test(t) && /user-agent:\s*\*/i.test(t)) issues.push({ code: "ROBOTS_BLOCKS_ALL", severity: "CRITICAL", url: u, message: "robots.txt disallows the entire site for all crawlers.", recommendation: "Remove 'Disallow: /' for production." });
    if (!/sitemap:/i.test(t)) issues.push({ code: "ROBOTS_NO_SITEMAP", severity: "LOW", url: u, message: "robots.txt does not reference a sitemap.", recommendation: `Add 'Sitemap: ${site.url}/sitemap.xml'.` });
    else if (!t.includes(`/sitemap.xml`)) issues.push({ code: "ROBOTS_SITEMAP_WRONG", severity: "MEDIUM", url: u, message: "robots.txt does not reference the website sitemap.", recommendation: `Add 'Sitemap: ${site.url}/sitemap.xml'.` });
    if (/^\s*disallow:\s*\/(technologies|academy|innovations|blog|about|contact)\/?\s*$/im.test(t)) issues.push({ code: "ROBOTS_BLOCKS_SECTION", severity: "CRITICAL", url: u, message: "robots.txt blocks a public section of the website.", recommendation: "Disallow only /admin and /api." });
  } catch (e) {
    issues.push({ code: "ROBOTS_UNREACHABLE", severity: "MEDIUM", url: u, message: `robots.txt could not be fetched: ${e instanceof Error ? e.message : e}`, recommendation: "Check the root site's robots.txt." });
  }
}

const REQUIRED_LD: Record<string, string[]> = { Course: ["name", "description", "provider"], Article: ["headline", "datePublished", "author"], FAQPage: ["mainEntity"], BreadcrumbList: ["itemListElement"], EducationalOrganization: ["name", "url"] };

export async function runAudit(log: (m: string) => void = () => {}) {
  const base = auditBase();
  const run = await db().auditRun.create({ data: { baseUrl: base } });
  const issues: Issue[] = [];
  const o = origin(base);
  const toLocal = (u: string) => (u.startsWith("http") ? `${o}${new URL(u).pathname}${new URL(u).search}` : new URL(u, `${o}`).toString());
  const inScope = (u: string) => { const p = new URL(u).pathname; return !p.startsWith("/admin") && !p.startsWith("/api"); };

  const sitemap = (await sitemapUrls(base, issues)).map(toLocal);
  const queue = [...new Set([`${base}/`, ...sitemap])];
  const seen = new Set<string>();
  const pages = new Map<string, Page>();
  const inbound = new Map<string, Set<string>>();
  const brokenFrom = new Map<string, Set<string>>();

  while (queue.length && seen.size < 400) {
    const batch = queue.splice(0, 4).filter((u) => !seen.has(u));
    batch.forEach((u) => seen.add(u));
    await Promise.all(batch.map(async (u) => {
      try {
        const p = await fetchPage(u);
        pages.set(u, p);
        for (const href of p.links) {
          if (/^(mailto:|tel:|javascript:|#)/.test(href) || /^https?:\/\//.test(href) && origin(href) !== o && !href.startsWith(site.url)) continue;
          let abs: string;
          try { abs = new URL(href.replace(/#.*$/, ""), u).toString(); } catch { continue; }
          if (origin(abs) !== o && !abs.startsWith(site.url)) continue;
          abs = toLocal(abs);
          if (!inScope(abs) || /\.(png|jpe?g|webp|svg|ico|pdf|xml|txt)(\?|$)/i.test(abs) || /\/admin(\/|$)/.test(abs)) continue;
          (inbound.get(abs) ?? inbound.set(abs, new Set()).get(abs)!).add(u);
          if (!seen.has(abs) && !queue.includes(abs)) queue.push(abs);
        }
      } catch (e) {
        issues.push({ code: "PAGE_UNREACHABLE", severity: "CRITICAL", url: u, message: `Request failed: ${e instanceof Error ? e.message : e}`, recommendation: "Check hosting availability and the route." });
      }
    }));
  }
  log(`Crawled ${pages.size} pages`);

  const titles = new Map<string, string[]>(), descs = new Map<string, string[]>();
  const sitemapSet = new Set(sitemap);
  const expectedOrigin = site.url;

  for (const [u, p] of pages) {
    const path = new URL(u).pathname;
    if (p.chain.length) {
      const inb = [...(inbound.get(u) ?? [])][0];
      issues.push({ code: p.chain.length >= 2 ? "REDIRECT_CHAIN" : "REDIRECT", severity: p.chain.length >= 2 ? "HIGH" : "LOW", url: u, message: `${p.chain.length} redirect hop(s) before reaching ${p.url}.`, recommendation: "Link directly to the final URL and collapse redirect chains into a single 301.", details: { chain: p.chain, linkedFrom: inb } });
    }
    if (p.status >= 400) {
      const from = [...(inbound.get(u) ?? [])];
      issues.push({ code: "BROKEN_PAGE", severity: "CRITICAL", url: u, message: `Returns HTTP ${p.status}.`, recommendation: "Restore the page, redirect it with a 301, or remove links pointing to it.", details: { linkedFrom: from.slice(0, 10) } });
      for (const f of from) (brokenFrom.get(f) ?? brokenFrom.set(f, new Set()).get(f)!).add(u);
      continue;
    }
    if (!p.html) continue;
    const noindex = /noindex/i.test(p.robots) || /noindex/i.test(p.xRobots);
    if (noindex && sitemapSet.has(u)) issues.push({ code: "NOINDEX_IN_SITEMAP", severity: "HIGH", url: u, message: "Page is marked noindex but listed in the sitemap.", recommendation: "Remove it from the sitemap or remove the noindex directive." });
    if (noindex) continue;

    if (!p.title) issues.push({ code: "TITLE_MISSING", severity: "CRITICAL", url: u, message: "Missing <title>.", recommendation: "Add a unique title of 30–65 characters including the page's main topic." });
    else {
      if (p.title.length > 65) issues.push({ code: "TITLE_LONG", severity: "LOW", url: u, message: `Title is ${p.title.length} characters and may be truncated.`, recommendation: "Shorten to ≤ 65 characters.", details: { title: p.title } });
      if (p.title.length < 20) issues.push({ code: "TITLE_SHORT", severity: "LOW", url: u, message: `Title is only ${p.title.length} characters.`, recommendation: "Describe the page's topic more fully (30–65 characters).", details: { title: p.title } });
      titles.set(p.title, [...(titles.get(p.title) ?? []), u]);
    }
    if (!p.description) issues.push({ code: "DESCRIPTION_MISSING", severity: "HIGH", url: u, message: "Missing meta description.", recommendation: "Add a compelling 120–160 character description." });
    else {
      if (p.description.length > 165) issues.push({ code: "DESCRIPTION_LONG", severity: "LOW", url: u, message: `Description is ${p.description.length} characters.`, recommendation: "Trim to ≤ 160 characters.", details: { description: p.description } });
      if (p.description.length < 70) issues.push({ code: "DESCRIPTION_SHORT", severity: "LOW", url: u, message: `Description is only ${p.description.length} characters.`, recommendation: "Expand to 120–160 characters.", details: { description: p.description } });
      descs.set(p.description, [...(descs.get(p.description) ?? []), u]);
    }
    if (p.h1 === 0) issues.push({ code: "H1_MISSING", severity: "HIGH", url: u, message: "No <h1> heading.", recommendation: "Add exactly one H1 stating the page's topic." });
    if (p.h1 > 1) issues.push({ code: "H1_MULTIPLE", severity: "MEDIUM", url: u, message: `${p.h1} <h1> headings.`, recommendation: "Use one H1 per page." });
    if (!p.canonical) issues.push({ code: "CANONICAL_MISSING", severity: "HIGH", url: u, message: "No canonical link.", recommendation: "Add a self-referencing absolute canonical URL." });
    else {
      let cp: URL | null = null;
      try { cp = new URL(p.canonical); } catch {}
      if (!cp) issues.push({ code: "CANONICAL_INVALID", severity: "HIGH", url: u, message: `Canonical "${p.canonical}" is not an absolute URL.`, recommendation: "Use a full https:// canonical URL." });
      else {
        if (cp.origin !== expectedOrigin) issues.push({ code: "CANONICAL_HOST", severity: "HIGH", url: u, message: `Canonical points to ${cp.origin}, expected ${expectedOrigin}.`, recommendation: "Set the canonical to the production origin.", details: { canonical: p.canonical } });
        if (cp.pathname.replace(/\/$/, "") !== path.replace(/\/$/, "")) issues.push({ code: "CANONICAL_MISMATCH", severity: "HIGH", url: u, message: `Canonical path ${cp.pathname} differs from this page's path.`, recommendation: "Make the canonical self-referencing unless this is intentional duplicate content.", details: { canonical: p.canonical } });
      }
    }
    if (p.imgsNoAlt) issues.push({ code: "IMG_ALT_MISSING", severity: "MEDIUM", url: u, message: `${p.imgsNoAlt} image(s) without an alt attribute.`, recommendation: "Add descriptive alt text (or alt=\"\" for purely decorative images)." });
    if (p.ldInvalid) issues.push({ code: "LD_INVALID_JSON", severity: "HIGH", url: u, message: `${p.ldInvalid} JSON-LD block(s) are not valid JSON.`, recommendation: "Fix the structured data syntax." });
    for (const d of p.ld as Record<string, unknown>[]) {
      const t = String(d["@type"] ?? "");
      const need = REQUIRED_LD[t];
      if (!t) issues.push({ code: "LD_NO_TYPE", severity: "MEDIUM", url: u, message: "A JSON-LD block has no @type.", recommendation: "Declare a schema.org @type." });
      else if (need) { const miss = need.filter((k) => d[k] === undefined); if (miss.length) issues.push({ code: "LD_MISSING_FIELDS", severity: "MEDIUM", url: u, message: `${t} structured data is missing: ${miss.join(", ")}.`, recommendation: "Add the required properties.", details: { type: t, missing: miss } }); }
    }
    if (p.ms > 3000) issues.push({ code: "SLOW_PAGE", severity: "HIGH", url: u, message: `Response took ${p.ms} ms.`, recommendation: "Investigate server response time, caching and payload size." });
    else if (p.ms > 1500) issues.push({ code: "SLOW_PAGE", severity: "MEDIUM", url: u, message: `Response took ${p.ms} ms.`, recommendation: "Improve caching or reduce server work." });
    if (p.words < 120 && path !== "/") issues.push({ code: "THIN_CONTENT", severity: "LOW", url: u, message: `Only ~${p.words} words of main content.`, recommendation: "Add substantive, useful content or noindex the page." });
    if (!sitemapSet.has(u) && !/\/admin/.test(u)) issues.push({ code: "NOT_IN_SITEMAP", severity: "MEDIUM", url: u, message: "Indexable page is not listed in the sitemap.", recommendation: "Add it to sitemap.ts." });
  }
  for (const [t, urls] of titles) if (urls.length > 1) for (const u of urls) issues.push({ code: "TITLE_DUPLICATE", severity: "HIGH", url: u, message: `Title "${t}" is used on ${urls.length} pages.`, recommendation: "Give each page a unique title.", details: { also: urls.filter((x) => x !== u) } });
  for (const [t, urls] of descs) if (urls.length > 1) for (const u of urls) issues.push({ code: "DESCRIPTION_DUPLICATE", severity: "MEDIUM", url: u, message: `The same description is used on ${urls.length} pages.`, recommendation: "Write a unique description per page.", details: { also: urls.filter((x) => x !== u) } });
  for (const [from, set] of brokenFrom) issues.push({ code: "BROKEN_LINK", severity: "HIGH", url: from, message: `Links to ${set.size} broken URL(s): ${[...set].slice(0, 3).join(", ")}`, recommendation: "Update or remove these links." });
  for (const u of sitemap) {
    const p = pages.get(u);
    if (p && p.status >= 400) issues.push({ code: "SITEMAP_BAD_URL", severity: "HIGH", url: u, message: `Sitemap lists a URL that returns ${p.status}.`, recommendation: "Remove it from the sitemap." });
    const root = `${o}/`;
    const inb = [...(inbound.get(u) ?? [])].filter((x) => x !== u);
    if (p && p.status < 400 && u !== root && u !== `${base}/` && !inb.length) issues.push({ code: "ORPHAN_PAGE", severity: "MEDIUM", url: u, message: "No internal links point to this page (orphan).", recommendation: "Link to it from relevant pages, menus or related-content blocks." });
  }

  // ---- additional checks: redirects loops, HTTPS, mobile indicator, mixed content, headings, images, pagination, external links
  const siteIsHttps = site.url.startsWith("https://");
  if (!siteIsHttps) issues.push({ code: "HTTPS_MISSING", severity: "CRITICAL", url: site.url, message: "The canonical site URL is not served over HTTPS.", recommendation: "Serve the site over HTTPS and set NEXT_PUBLIC_SITE_URL to the https:// origin." });
  const imgSizeCache = new Map<string, number | null>();
  const imgSize = async (abs: string) => {
    if (imgSizeCache.has(abs)) return imgSizeCache.get(abs)!;
    let n: number | null = null;
    try { const r = await fetch(abs, { method: "HEAD", signal: AbortSignal.timeout(10_000), headers: { "User-Agent": "CognicsaSeoAudit/1.0" } }); const l = Number(r.headers.get("content-length")); n = r.ok && Number.isFinite(l) && l > 0 ? l : null; } catch { n = null; }
    imgSizeCache.set(abs, n);
    return n;
  };
  let imgChecks = 0;
  for (const [u, p] of pages) {
    if (p.loop) issues.push({ code: "REDIRECT_LOOP", severity: "CRITICAL", url: u, message: "The redirects form a loop and never reach a page.", recommendation: "Fix the redirect rules so the chain ends at a final URL." });
    if (!p.html || p.status >= 400 || /noindex/i.test(p.robots) || /noindex/i.test(p.xRobots)) continue;
    if (!p.viewport) issues.push({ code: "VIEWPORT_MISSING", severity: "MEDIUM", url: u, message: "No <meta name=\"viewport\">: the page may not render properly on phones.", recommendation: "Add <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">." });
    if (p.mixed.length) issues.push({ code: "MIXED_CONTENT", severity: "HIGH", url: u, message: `${p.mixed.length} resource(s) load over insecure http:// on an https page: ${p.mixed.slice(0, 2).join(", ")}`, recommendation: "Load every image, script, stylesheet and frame over https://.", details: { resources: p.mixed.slice(0, 10) } });
    if (p.headingSkips.length) issues.push({ code: "HEADING_SKIP", severity: "LOW", url: u, message: `Heading levels skip: ${[...new Set(p.headingSkips)].slice(0, 3).join(", ")}.`, recommendation: "Keep headings in order (H1, then H2, then H3) so the outline is clear to users and crawlers." });
    const big: string[] = [];
    for (const src of p.imgSrcs.slice(0, 12)) {
      if (imgChecks >= 60) break;
      let abs: string; try { abs = new URL(src, u).toString(); } catch { continue; }
      if (origin(abs) !== o) continue;
      imgChecks++;
      const bytes = await imgSize(abs);
      if (bytes && bytes > 500_000) big.push(`${new URL(abs).pathname} (${Math.round(bytes / 1024)} KB)`);
    }
    if (big.length) issues.push({ code: "IMG_OVERSIZED", severity: "MEDIUM", url: u, message: `${big.length} image(s) over 500 KB: ${big.slice(0, 2).join(", ")}`, recommendation: "Resize to the displayed size and serve a modern format (WebP/AVIF) with next/image.", details: { images: big } });
    for (const href of p.pagination) {
      let abs: string; try { abs = new URL(href, u).toString(); } catch { continue; }
      try { const r = await fetch(abs, { method: "HEAD", redirect: "follow", signal: AbortSignal.timeout(10_000) }); if (!r.ok) issues.push({ code: "PAGINATION_BROKEN", severity: "LOW", url: u, message: `rel=next/prev points to ${abs}, which returns ${r.status}.`, recommendation: "Fix or remove the pagination link." }); } catch { issues.push({ code: "PAGINATION_BROKEN", severity: "LOW", url: u, message: `rel=next/prev points to ${abs}, which could not be fetched.`, recommendation: "Fix or remove the pagination link." }); }
    }
  }
  // External links: only clearly dead targets are reported. Sites that block bots (401/403/429/999) are "unverified", not "broken".
  const ext = new Map<string, Set<string>>();
  for (const [u, p] of pages) for (const href of p.links) {
    if (!/^https?:\/\//i.test(href)) continue;
    let h: URL; try { h = new URL(href); } catch { continue; }
    if (h.origin === o || href.startsWith(site.url)) continue;
    h.hash = "";
    (ext.get(h.toString()) ?? ext.set(h.toString(), new Set()).get(h.toString())!).add(u);
  }
  let extChecked = 0, extUnverified = 0;
  for (const [target, froms] of [...ext].slice(0, 60)) {
    extChecked++;
    let status = 0, dns = false;
    try {
      let r = await fetch(target, { method: "HEAD", redirect: "follow", signal: AbortSignal.timeout(10_000), headers: { "User-Agent": "CognicsaSeoAudit/1.0" } });
      if (r.status === 405 || r.status === 501) r = await fetch(target, { method: "GET", redirect: "follow", signal: AbortSignal.timeout(10_000), headers: { "User-Agent": "CognicsaSeoAudit/1.0" } });
      status = r.status;
    } catch (e) { dns = (e as { cause?: { code?: string } }).cause?.code === "ENOTFOUND"; }
    if (status === 404 || status === 410 || (status >= 500 && status !== 503) || dns) {
      for (const f of froms) issues.push({ code: "EXTERNAL_BROKEN_LINK", severity: "MEDIUM", url: f, message: `External link ${target} ${status ? `returns HTTP ${status}` : "could not be reached"}.`, recommendation: "Update or remove the link." });
    } else if (!status || [401, 403, 429, 999].includes(status)) extUnverified++;
  }
  log(`External links checked: ${extChecked}${ext.size > 60 ? ` of ${ext.size}` : ""}${extUnverified ? `, ${extUnverified} could not be verified (blocked or timed out)` : ""}`);
  await checkRobots(issues);

  await db().auditIssue.createMany({ data: issues.map((i) => ({ runId: run.id, code: i.code, severity: i.severity, url: i.url, message: i.message, recommendation: i.recommendation, details: (i.details ?? undefined) as never })) });
  const summary: Record<string, unknown> = issues.reduce<Record<string, number>>((a, i) => ((a[i.severity] = (a[i.severity] ?? 0) + 1), a), {});
  summary.health = technicalHealth(pages.size, [...pages.keys()], issues);
  await db().auditRun.update({ where: { id: run.id }, data: { status: "DONE", finishedAt: new Date(), pagesCrawled: pages.size, summary: summary as never } });
  const proposals = await proposeFixes(run.id, log);
  log(`${issues.length} issues, ${proposals} fix proposals`);
  return { runId: run.id, pages: pages.size, issues: issues.length, proposals };
}

/** Creates reviewable fix proposals (title/description) for pages we own. Nothing is applied until approved. */
async function proposeFixes(runId: string, log: (m: string) => void) {
  const fixable = await db().auditIssue.findMany({ where: { runId, code: { in: ["TITLE_MISSING", "TITLE_LONG", "TITLE_SHORT", "TITLE_DUPLICATE", "DESCRIPTION_MISSING", "DESCRIPTION_LONG", "DESCRIPTION_SHORT", "DESCRIPTION_DUPLICATE"] } } });
  const inv = await inventory();
  const byPath = new Map(inv.map((p) => [p.path, p]));
  const toPath = (u: string) => new URL(u).pathname || "/";
  const seenPairs = new Set<string>();
  let n = 0;
  for (const i of fixable) {
    const path = toPath(i.url);
    const page = byPath.get(path);
    const field = i.code.startsWith("TITLE") ? "title" : "description";
    const key = `${path}|${field}`;
    if (!page || seenPairs.has(key)) continue;
    seenPairs.add(key);
    if (await db().seoProposal.findFirst({ where: { path, field, status: "PENDING" } })) continue;
    const current = (i.details as { title?: string; description?: string } | null)?.[field] ?? null;
    let proposed: string | null = null;
    try {
      const r = await llmJson<{ value: string }>("audit", `Write a new SEO ${field} for this page of the Cognicsa website (Bengaluru technology company: AI and software engineering, embedded systems, automation, and Cognicsa Academy training). ${field === "title" ? "Max 60 characters, unique, include the main topic." : "120–155 characters, compelling, accurate, no hype."}\nPage: ${page.title}\nSummary: ${page.description}\nProblem: ${i.message}\nReturn JSON {"value":"..."}`, { purpose: "seo_fix" });
      proposed = r.value?.trim() || null;
    } catch (e) {
      if (!(e instanceof AiNotConfigured)) log(`LLM fix failed for ${path}: ${e instanceof Error ? e.message : e}`);
    }
    if (!proposed) proposed = field === "title" ? (page.title.length > 60 ? `${page.title.slice(0, 57).trimEnd()}…` : page.title) : (page.description.length > 155 ? `${page.description.slice(0, 152).trimEnd()}…` : page.description);
    if (!proposed || proposed === current) continue;
    await db().seoProposal.create({ data: { path, field, current, proposed, rationale: i.message, origin: "AUDIT" } });
    n++;
  }
  return n;
}
