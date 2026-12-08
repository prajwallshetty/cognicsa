import { submitForm, rateLimited } from "@/lib/cms/forms";

/** Public form endpoint: same-origin JSON, size-limited, rate-limited per IP, validated server-side. */
export async function POST(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) return Response.json({ ok: false, error: "Refused" }, { status: 403 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
  if (rateLimited(ip)) return Response.json({ ok: false, error: "Too many submissions. Please try again later." }, { status: 429 });
  const text = await req.text();
  if (text.length > 20_000) return Response.json({ ok: false, error: "Submission too large." }, { status: 413 });
  let body: Record<string, unknown>;
  try { body = JSON.parse(text); if (!body || typeof body !== "object" || Array.isArray(body)) throw 0; } catch { return Response.json({ ok: false, error: "Invalid request." }, { status: 400 }); }
  const { slug } = await ctx.params;
  const r = await submitForm(slug, body, { sourcePage: typeof body.sourcePage === "string" ? body.sourcePage.slice(0, 200) : undefined });
  return Response.json(r, { status: r.ok ? 200 : r.errors ? 422 : 400 });
}
