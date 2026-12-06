import "server-only";
import * as cheerio from "cheerio";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { db } from "@/lib/prisma";
import { llmJson } from "@/lib/integrations/ai/run";
import { allPosts } from "@/lib/blog/posts";
import { offerings } from "@/lib/seo/catalogue";
import { notify } from "@/lib/services/jobs/notify";

const UA = "CognicsaSeoBot/1.0 (competitive research; respects robots.txt)";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const privateIp = (ip: string) => /^(10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|0\.|::1$|fc|fd|fe80)/i.test(ip);
/** Competitor monitoring only fetches public internet hosts. */
async function assertPublic(host: string) {
  if (process.env.COMPETITOR_ALLOW_PRIVATE === "1") return;
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) throw new Error("Private hosts are not allowed.");
  let ips: string[];
  try { ips = isIP(host) ? [host] : (await lookup(host, { all: true })).map((a) => a.address); } catch { throw new Error(`Could not resolve ${host}.`); }
  if (!ips.length || ips.some(privateIp)) throw new Error("This host resolves to a private network address.");
}

export function normaliseDomain(input: string): string {
  const d = input.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  if (!/^[a-z0-9.-]+\.[a-z]{2,}(:\d+)?$/.test(d) && !(process.env.COMPETITOR_ALLOW_PRIVATE === "1" && /^localhost(:\d+)?$/.test(d))) throw new Error("Enter a domain such as example.com.");
  return d;
}

export async function addCompetitor(input: string, label?: string) {
  const domain = normaliseDomain(input);
  await assertPublic(domain.replace(/:\d+$/, ""));
  return db().competitor.upsert({ where: { domain }, create: { domain, label: label || null }, update: { active: true, label: label || undefined } });
}

const scheme = (d: string) => (process.env.COMPETITOR_ALLOW_PRIVATE === "1" && d.startsWith("localhost") ? "http" : "https");
/** Fetches a public URL. Redirects are followed manually (max 3) and every hop is re-checked, so a public page cannot bounce the crawler to an internal address. */
async function get(url: string, max = 600_000): Promise<{ status: number; text: string } | null> {
  try {
    let u = url;
    for (let hop = 0; hop < 4; hop++) {
      await assertPublic(new URL(u).hostname);
      const res = await fetch(u, { headers: { "User-Agent": UA, Accept: "text/html,application/xml,text/xml,text/plain" }, redirect: "manual", signal: AbortSignal.timeout(12_000) });
      const loc = res.headers.get("location");
      if (res.status >= 300 && res.status < 400 && loc) { u = new URL(loc, u).toString(); continue; }
      const buf = Buffer.from(await res.arrayBuffer()).subarray(0, max);
      return { status: res.status, text: buf.toString("utf8") };
    }
    return null;
  } catch { return null; }
}

function robotsRules(txt: string): { disallow: string[]; sitemaps: string[] } {
  const disallow: string[] = [], sitemaps: string[] = [];
  let applies = false;
  for (const raw of txt.split("\n")) {
    const line = raw.replace(/#.*/, "").trim();
    const [k, ...v] = line.split(":"); const val = v.join(":").trim();
    if (/^user-agent$/i.test(k)) applies = val === "*" || /cognicsa/i.test(val);
    else if (/^disallow$/i.test(k) && applies && val) disallow.push(val);
    else if (/^sitemap$/i.test(k) && val) sitemaps.push(val);
  }
  return { disallow, sitemaps };
}
const allowed = (path: string, dis: string[]) => !dis.some((d) => path.startsWith(d.replace(/\*$/, "")));

async function sitemapUrls(url: string, depth = 0): Promise<string[]> {
  const r = await get(url, 2_000_000);
  if (!r || r.status >= 400) return [];
  const locs = [...r.text.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1]);
  if (/<sitemapindex/i.test(r.text) && depth < 1) { const out: string[] = []; for (const s of locs.slice(0, 8)) out.push(...(await sitemapUrls(s, depth + 1))); return out; }
  return locs;
}

const COURSEY = /(course|program|training|bootcamp|certif|workshop|diploma|masters?)/i;

/** Crawls a competitor's PUBLIC sitemap and stores only URL, title, description and headings of a limited number of new pages. */
export async function crawlCompetitor(id: string, log: (m: string) => void = () => {}, maxFetch = 25) {
  const c = await db().competitor.findUniqueOrThrow({ where: { id } });
  const host = c.domain.replace(/:\d+$/, "");
  const started = new Date();
  try {
    await assertPublic(host);
    const base = `${scheme(c.domain)}://${c.domain}`;
    const rb = await get(`${base}/robots.txt`);
    const rules = rb && rb.status < 400 ? robotsRules(rb.text) : { disallow: [], sitemaps: [] };
    const maps = rules.sitemaps.length ? rules.sitemaps : [`${base}/sitemap.xml`];
    const urls = [...new Set((await Promise.all(maps.map((m) => sitemapUrls(m)))).flat())].filter((u) => { try { const x = new URL(u); return x.host === c.domain && allowed(x.pathname, rules.disallow); } catch { return false; } }).slice(0, 600);
    if (!urls.length) throw new Error("No public sitemap URLs found (or robots.txt disallows them).");
    const known = new Map((await db().competitorPage.findMany({ where: { competitorId: id }, select: { url: true } })).map((p) => [p.url, true]));
    const fresh = urls.filter((u) => !known.has(u));
    // Record structure for every URL; fetch metadata only for the most content-like new ones.
    for (const u of urls) {
      const section = new URL(u).pathname.split("/").filter(Boolean)[0] ?? "/";
      await db().competitorPage.upsert({ where: { competitorId_url: { competitorId: id, url: u } }, create: { competitorId: id, url: u, section }, update: { lastSeenAt: new Date(), section } });
    }
    const pick = fresh.sort((a, b) => Number(COURSEY.test(b)) - Number(COURSEY.test(a))).slice(0, maxFetch);
    let fetched = 0;
    for (const u of pick) {
      await sleep(600);
      const r = await get(u);
      if (!r || r.status >= 400 || !/<html|<title/i.test(r.text)) continue;
      const $ = cheerio.load(r.text);
      await db().competitorPage.update({ where: { competitorId_url: { competitorId: id, url: u } }, data: { title: $("title").first().text().trim().slice(0, 200) || null, description: ($('meta[name="description"]').attr("content") ?? "").trim().slice(0, 300) || null, headings: $("h1,h2").slice(0, 12).map((_, e) => $(e).text().trim().slice(0, 120)).get() as never } });
      fetched++;
    }
    await db().competitor.update({ where: { id }, data: { lastCrawlAt: new Date(), lastError: null } });
    log(`${c.domain}: ${urls.length} URLs, ${fresh.length} new, ${fetched} read`);
    return { urls: urls.length, fresh: fresh.length, fetched, since: started };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await db().competitor.update({ where: { id }, data: { lastError: msg.slice(0, 300), lastCrawlAt: new Date() } });
    log(`${c.domain}: ${msg}`);
    throw e;
  }
}

/** Changes in the competitor's public site since the previous crawl. */
export async function competitorChanges(id: string) {
  const c = await db().competitor.findUniqueOrThrow({ where: { id }, include: { pages: true } });
  const cutoff = c.lastCrawlAt ? new Date(c.lastCrawlAt.getTime() - 60_000) : new Date();
  const sections = new Map<string, number>();
  for (const p of c.pages) sections.set(p.section ?? "/", (sections.get(p.section ?? "/") ?? 0) + 1);
  const firstEver = c.pages.every((p) => p.firstSeenAt >= new Date(c.createdAt.getTime() - 1000) && p.firstSeenAt >= cutoff);
  return {
    total: c.pages.length,
    newPages: firstEver ? [] : c.pages.filter((p) => p.firstSeenAt >= cutoff),
    removed: c.pages.filter((p) => p.lastSeenAt < cutoff),
    sections: [...sections].sort((a, b) => b[1] - a[1]).slice(0, 12),
    courses: c.pages.filter((p) => COURSEY.test(p.url) && p.title).slice(0, 25),
    baselineOnly: firstEver,
  };
}

/** AI interpretation of competitor titles/headings versus our coverage. Produces content-gap ACTIONS, never copied content. */
export async function analyseCompetitors(log: (m: string) => void = () => {}) {
  const comps = await db().competitor.findMany({ where: { active: true }, include: { pages: { where: { title: { not: null } }, orderBy: { firstSeenAt: "desc" }, take: 40 } } });
  const pages = comps.flatMap((c) => c.pages.map((p) => ({ domain: c.domain, url: p.url, title: p.title, headings: (p.headings as string[] | null)?.slice(0, 6) })));
  if (!pages.length) { log("No competitor pages with metadata to analyse"); return 0; }
  const ours = [...(await allPosts()).map((p) => p.title), ...offerings.map((o) => o.name)];
  const res = await llmJson<{ gaps: { topic: string; why: string; urls: string[] }[] }>("research",
    `You are an SEO analyst for Cognicsa (cognicsa.com: AI and software engineering services, embedded systems, automation, and Cognicsa Academy training, Bengaluru). Below are the PUBLIC titles and headings of competitor pages (metadata only) and the titles of OUR content.
Identify up to 6 topics that competitors cover which we do not cover well and which a learner could plausibly search for. Describe topics in your own words; NEVER reproduce competitor wording or suggest copying their content. Cite the competitor URLs that support each topic. If nothing is clearly missing, return an empty list.
OUR CONTENT: ${JSON.stringify(ours)}\nCOMPETITOR PAGES: ${JSON.stringify(pages)}
Return JSON {"gaps":[{"topic":"search-style topic phrase","why":"one sentence","urls":["competitor urls"]}]}`, { purpose: "competitor_analysis" });
  const valid = new Set(pages.map((p) => p.url));
  let n = 0;
  for (const g of res.gaps ?? []) {
    const topic = g.topic?.trim().toLowerCase().slice(0, 120);
    const urls = (g.urls ?? []).filter((u) => valid.has(u)).slice(0, 4);
    if (!topic || !urls.length) continue;
    const base = `competitor_gap:${topic}`;
    if (await db().seoAction.findFirst({ where: { dedupeKey: { startsWith: `${base}#` } } })) continue;
    await db().seoAction.create({ data: {
      kind: "content_gap", title: `Competitor topic we don't cover: “${topic}”`, reason: `${g.why} (AI interpretation of competitor page titles/headings.)`, origin: "competitor", basis: "ai",
      evidence: { query: topic, competitorUrls: urls, note: "Competitor demand is not measured; this is an AI reading of public titles." } as never,
      impact: { label: "Unknown demand — verify before investing", estimate: null, unit: "", basis: "AI interpretation", note: "No search-volume data." } as never,
      priority: 25, confidence: "LOW", confidenceWhy: "A competitor covering a topic does not prove it is valuable for you.", difficulty: "MEDIUM", risk: "LOW",
      solution: "Plan an original article that answers the reader's question behind this topic, in Cognicsa's own words and with Cognicsa-specific examples.",
      payload: { query: topic } as never, successMetric: { metric: "impressions", windowDays: 28, scope: { query: topic } } as never, dedupeKey: `${base}#${Date.now()}`,
    } });
    n++;
  }
  log(`${n} competitor-derived topic(s) added to the action queue`);
  return n;
}

export async function scanCompetitors(log: (m: string) => void = () => {}) {
  const comps = await db().competitor.findMany({ where: { active: true } });
  if (!comps.length) { log("No competitors configured"); return { crawled: 0, topics: 0 }; }
  let crawled = 0; const failed: string[] = [];
  for (const c of comps) { try { await crawlCompetitor(c.id, log); crawled++; } catch { failed.push(c.domain); } }
  const topics = crawled ? await analyseCompetitors(log).catch((e) => { log(`Analysis skipped: ${e instanceof Error ? e.message : e}`); return 0; }) : 0;
  if (failed.length) await notify("warning", "Competitor scan problems", `Could not crawl: ${failed.join(", ")}`);
  return { crawled, topics };
}
