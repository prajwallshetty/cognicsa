import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Keeps unknown URLs returning a real HTTP 404 now that CMS pages render from a catch-all route.
 * The site layout streams (loading UI), so a page that calls notFound() after the shell has started would answer 200.
 * Only paths outside the site's built-in sections are checked, so existing routes are never touched or slowed.
 */
const BUILT_IN = new Set(["technologies", "academy", "innovations", "about", "contact", "privacy", "terms", "blog"]);

export async function proxy(req: NextRequest) {
  const path = decodeURIComponent(req.nextUrl.pathname).replace(/\/+$/, "").toLowerCase();
  const first = path.split("/")[1] ?? "";
  if (!first || BUILT_IN.has(first)) return NextResponse.next();
  try {
    const r = await fetch(new URL(`/api/cms/exists?slug=${encodeURIComponent(path.slice(1))}`, req.url), { headers: { "x-proxy-check": "1" } });
    if (r.status === 200) return NextResponse.next();
  } catch { /* fall through: treat as unknown */ }
  return NextResponse.rewrite(new URL("/__not-found", req.url));
}

export const config = { matcher: ["/((?!_next/|api/|admin|media/|cms-preview/|.*\\..*).*)"] };
