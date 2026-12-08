import "server-only";
import * as cheerio from "cheerio";
import { db } from "@/lib/prisma";
import { llmJson } from "@/lib/integrations/ai/run";
import { site } from "@/lib/site";
import { normalizePath } from "./paths";
import { auditBase } from "./audit";
import { inventory } from "./inventory";

export type Analysis = {
  path: string;
  url: string;
  current: { title: string; description: string; h1: string[]; h2: string[]; words: number; images: { src: string; alt: string | null }[]; schemaTypes: string[]; internalLinks: number; canonical: string | null };
  issues: string[];
  ai: null | {
    targetKeywords: string[];
    title: string;
    description: string;
    headings: string[];
    content: string[];
    internalLinks: { anchor: string; to: string; reason: string }[];
    images: string[];
    structuredData: string[];
  };
  aiError: string | null;
};

/** Only pages of this website may be analysed (prevents the tool being used to fetch arbitrary URLs). */
export function resolveSiteUrl(input: string): { path: string; fetchUrl: string } {
  const trimmed = input.trim();
  let path: string;
  if (trimmed.startsWith("/")) path = trimmed;
  else {
    const u = new URL(trimmed);
    const okHost = [new URL(site.url).origin, new URL(auditBase()).origin].includes(u.origin);
    if (!okHost) throw new Error(`Only pages on ${site.url} can be analysed.`);
    path = u.pathname;
  }
  path = path.replace(/[?#].*$/, "");
  path = normalizePath(path);
  if (path.startsWith("/admin") || path.startsWith("/api")) throw new Error("This page cannot be analysed.");
  return { path, fetchUrl: `${auditBase()}${path === "/" ? "/" : path}` };
}

export async function analysePage(input: string): Promise<Analysis> {
  const { path, fetchUrl } = resolveSiteUrl(input);
  const res = await fetch(fetchUrl, { headers: { "User-Agent": "CognicsaSeoAudit/1.0" }, redirect: "follow", signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`The page returned HTTP ${res.status}.`);
  const $ = cheerio.load(await res.text());
  const ld: string[] = [];
  $('script[type="application/ld+json"]').each((_, e) => {
    try {
      const j = JSON.parse($(e).text());
      for (const x of Array.isArray(j) ? j : [j]) if (x["@type"]) ld.push(String(x["@type"]));
    } catch {}
  });
  const cur: Analysis["current"] = {
    title: $("title").first().text().trim(),
    description: $('meta[name="description"]').attr("content")?.trim() ?? "",
    h1: $("h1").map((_, e) => $(e).text().trim()).get(),
    h2: $("main h2").map((_, e) => $(e).text().trim()).get().slice(0, 20),
    words: $("main").text().split(/\s+/).filter(Boolean).length,
    images: $("img").map((_, e) => ({ src: $(e).attr("src") ?? "", alt: $(e).attr("alt") ?? null })).get(),
    schemaTypes: ld,
    internalLinks: $("main a[href^='/']").length,
    canonical: $('link[rel="canonical"]').attr("href") ?? null,
  };
  const issues: string[] = [];
  if (!cur.title) issues.push("Missing title.");
  else if (cur.title.length > 65) issues.push(`Title is ${cur.title.length} characters (aim for ≤ 65).`);
  if (!cur.description) issues.push("Missing meta description.");
  else if (cur.description.length < 120 || cur.description.length > 160) issues.push(`Description is ${cur.description.length} characters (aim for 120–160).`);
  if (cur.h1.length !== 1) issues.push(`Page has ${cur.h1.length} H1 headings (should be exactly 1).`);
  if (cur.words < 300) issues.push(`Only ~${cur.words} words of main content.`);
  if (cur.images.some((i) => i.alt === null)) issues.push("Some images have no alt attribute.");
  if (cur.internalLinks < 3) issues.push("Few internal links in the main content.");
  if (!ld.length) issues.push("No structured data found.");

  const inv = await inventory();
  const keywords = await db().keyword.findMany({ where: { status: { notIn: ["IGNORED", "ARCHIVED"] }, needsVerification: false }, take: 80 });
  let ai: Analysis["ai"] = null, aiError: string | null = null;
  try {
    ai = await llmJson<NonNullable<Analysis["ai"]>>(
      "writing",
      `You are an SEO editor for Cognicsa (cognicsa.com), a Bengaluru technology company: AI and software engineering services, embedded systems, automation, and Cognicsa Academy training. Analyse this page and propose improvements. Be specific, accurate, and never invent facts, statistics or outcomes about the Academy.
PAGE PATH: ${path}
CURRENT TITLE: ${cur.title}
CURRENT DESCRIPTION: ${cur.description}
H1: ${JSON.stringify(cur.h1)}  H2: ${JSON.stringify(cur.h2)}
WORDS: ${cur.words}  SCHEMA: ${JSON.stringify(ld)}  IMAGES: ${JSON.stringify(cur.images.slice(0, 8))}
TRACKED KEYWORDS: ${JSON.stringify(keywords.map((k) => k.term))}
OTHER PAGES (for internal links): ${JSON.stringify(inv.filter((p) => p.path !== path).map((p) => ({ path: p.path, title: p.title })).slice(0, 40))}
Return JSON: {"targetKeywords":["2-4 phrases"],"title":"≤60 chars","description":"120-155 chars","headings":["heading improvements"],"content":["content improvement suggestions"],"internalLinks":[{"anchor":"...","to":"/path","reason":"..."}],"images":["image optimisation suggestions"],"structuredData":["structured data recommendations"]}`,
      { purpose: "page_optimizer" },
    );
  } catch (e) {
    aiError = e instanceof Error ? e.message : String(e);
  }
  return { path, url: `${site.url}${path === "/" ? "" : path}`, current: cur, issues, ai, aiError };
}

/** Applies an approved, human-edited title/description to the public site (read by generateMetadata). */
export async function applyOverride(path: string, v: { title?: string; description?: string }, userEmail: string) {
  const title = v.title?.trim() || undefined, description = v.description?.trim() || undefined;
  if (title && title.length > 120) throw new Error("Title is too long (max 120 characters).");
  if (description && description.length > 320) throw new Error("Description is too long (max 320 characters).");
  await db().pageOverride.upsert({ where: { path }, create: { path, title, description, updatedBy: userEmail }, update: { ...(title ? { title } : {}), ...(description ? { description } : {}), updatedBy: userEmail } });
}
