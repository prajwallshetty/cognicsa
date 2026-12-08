import "server-only";
import * as cheerio from "cheerio";
import { cacheLife, cacheTag } from "next/cache";
import { routes } from "@/lib/routes";
import { site } from "@/lib/site";
import { allPosts } from "@/lib/blog/posts";
import { offeringByPath } from "./catalogue";

/**
 * "course" = an Academy programme page, "workshop" = an Academy workshop page, "service" = a Technologies
 * capability page, "article" = a blog article, "core" = every other page (home, division, about, contact, legal).
 */
export type PageInfo = {
  path: string;
  type: "course" | "workshop" | "service" | "article" | "core";
  title: string;
  description: string;
  text: string;
  /** Offering slug (programme, workshop or service) the page is about or points to. */
  courseSlug?: string;
  category?: string;
};

const crawlBase = () => (process.env.AUDIT_BASE_URL || site.url).replace(/\/$/, "");

type Seen = { title: string; description: string; text: string };

/** Reads a page's live title, description and main text. Never throws; null when the page cannot be fetched. */
async function read(path: string): Promise<Seen | null> {
  try {
    const r = await fetch(`${crawlBase()}${path}`, { headers: { "User-Agent": "CognicsaSeoInventory/1.0" }, signal: AbortSignal.timeout(8_000) });
    if (!r.ok || !(r.headers.get("content-type") ?? "").includes("text/html")) return null;
    const $ = cheerio.load(await r.text());
    $("script, style, noscript, svg").remove();
    return {
      title: $("title").first().text().trim(),
      description: $('meta[name="description"]').attr("content")?.trim() ?? "",
      text: $("main").text().replace(/\s+/g, " ").trim().slice(0, 20_000),
    };
  } catch {
    return null;
  }
}

/** Live view of the website's pages, re-read at most every few hours. Pages that cannot be fetched are left out. */
async function crawled(): Promise<Record<string, Seen>> {
  "use cache";
  cacheTag("inventory");
  cacheLife("hours");
  const out: Record<string, Seen> = {};
  const paths = routes.map((r) => r.path);
  for (let i = 0; i < paths.length; i += 5) {
    const batch = paths.slice(i, i + 5);
    const seen = await Promise.all(batch.map(read));
    batch.forEach((p, j) => seen[j] && (out[p] = seen[j]!));
  }
  return out;
}

const fallbackTitle = (path: string) =>
  path === "/" ? site.name : path.split("/").filter(Boolean).pop()!.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

/**
 * Every indexable page of the website: the routes in the sitemap (src/lib/routes.ts) plus articles published
 * from the admin panel. Titles, descriptions and text come from the live pages; offering pages fall back to the
 * content modules when the site cannot be reached.
 */
export async function inventory(opts: { live?: boolean } = {}): Promise<PageInfo[]> {
  // live: false skips the HTTP crawl of the site (used by admin page renders, which must never crawl); background jobs use the default.
  const [posts, live] = await Promise.all([allPosts(), opts.live === false ? Promise.resolve({} as Record<string, Seen>) : crawled()]);
  const pages = routes.map(({ path }): PageInfo => {
    const o = offeringByPath(path);
    const l = live[path];
    return {
      path,
      type: !o ? "core" : o.kind === "programme" ? "course" : o.kind,
      title: l?.title || o?.name || fallbackTitle(path),
      description: l?.description || "",
      text: [l?.text, o?.text].filter(Boolean).join(" "),
      courseSlug: o?.slug,
    };
  });
  return [
    ...pages,
    ...posts.map((p): PageInfo => ({
      path: `/blog/${p.slug}`,
      type: "article",
      title: p.metaTitle ?? p.title,
      description: p.description,
      courseSlug: p.courseSlug,
      category: p.category,
      text: [p.intro, ...p.sections.flatMap((s) => [s.h, ...s.body.map((b) => (typeof b === "string" ? b : "list" in b ? b.list.join(" ") : ""))])].join(" "),
    })),
  ];
}

export const tokens = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((t) => t.length > 2 && !STOP.has(t));
const STOP = new Set(["the", "and", "for", "with", "your", "you", "are", "how", "what", "that", "this", "from", "can", "not", "course", "courses", "best", "near", "online", "training", "bangalore", "bengaluru", "india", "cognicsa"]);

/** Same score as overlap(), for token sets built once (avoids rebuilding a page's set for every keyword). */
export const overlapSets = (A: Set<string>, B: Set<string>) => {
  if (!A.size || !B.size) return 0;
  const [small, big] = A.size <= B.size ? [A, B] : [B, A];
  let n = 0;
  for (const t of small) if (big.has(t)) n++;
  return n / Math.min(A.size, B.size);
};

export const overlap = (a: string[], b: string[]) => {
  const B = new Set(b);
  const A = new Set(a);
  if (!A.size || !B.size) return 0;
  let n = 0;
  for (const t of A) if (B.has(t)) n++;
  return n / Math.min(A.size, B.size);
};
