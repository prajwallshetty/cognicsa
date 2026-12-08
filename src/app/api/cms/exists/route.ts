import { getPublicPage } from "@/lib/cms/pages";

/** Internal check used by the proxy: does a published CMS page exist at this slug? Returns only 200 or 404, no content. */
export async function GET(req: Request) {
  const slug = (new URL(req.url).searchParams.get("slug") ?? "").toLowerCase().slice(0, 130);
  if (!/^[a-z0-9]+(\/[a-z0-9-]+){0,3}$|^[a-z0-9-]+$/.test(slug)) return new Response(null, { status: 404 });
  const p = await getPublicPage(slug);
  return new Response(null, { status: p ? 200 : 404, headers: { "Cache-Control": "no-store" } });
}
