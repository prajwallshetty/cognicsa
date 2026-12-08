import { currentUser } from "@/lib/auth/session";
import { record, routeName } from "@/lib/perf";

/** Receives the browser beacon. Authenticated, size-limited, numbers only; always 204 so it never blocks navigation. */
export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return new Response(null, { status: 204 }); // signed out (e.g. the beacon fired on sign-out): record nothing, raise no console error
  try {
    const text = await req.text();
    if (text.length > 2_000) return new Response(null, { status: 204 });
    const b = JSON.parse(text) as { path?: string; load?: number; ttfb?: number; metrics?: Record<string, number> };
    const path = routeName(String(b.path ?? "/"));
    if (!path.startsWith("/admin")) return new Response(null, { status: 204 });
    const num = (v: unknown, max: number) => (typeof v === "number" && Number.isFinite(v) && v >= 0 && v < max ? v : null);
    const load = num(b.load, 120_000); if (load != null) record("page", path, load);
    const ttfb = num(b.ttfb, 120_000); if (ttfb != null) record("vital", "TTFB", ttfb);
    for (const k of ["LCP", "FCP", "INP"]) { const v = num(b.metrics?.[k], 120_000); if (v != null) record("vital", k, v); }
    const cls = num(b.metrics?.CLS, 100); if (cls != null) record("vital", "CLS×1000", cls * 1000);
  } catch { /* malformed beacon: ignore */ }
  return new Response(null, { status: 204 });
}
