import { NextResponse, type NextRequest } from "next/server";
import { db, hasDb } from "@/lib/prisma";
import { trackingConfigUncached } from "@/lib/tracking-config";
import { TAG_FORMATS } from "@/lib/seo/tracking";

export type TagsSeen = { gtm?: { id: string; at: string }; ga4?: { ids: string[]; at: string } };

/**
 * A browser that loaded the configured tags (after consent) reports which containers it saw, once per session. Only
 * tag IDs are accepted, and only ones that match the current configuration; at most one write per ten minutes.
 */
export async function POST(req: NextRequest) {
  if (!hasDb) return new NextResponse(null, { status: 204 });
  const text = (await req.text()).slice(0, 1000);
  let body: { gtm?: unknown; ga4?: unknown };
  try { body = JSON.parse(text); } catch { return new NextResponse(null, { status: 400 }); }
  const cfg = await trackingConfigUncached();
  const gtm = typeof body.gtm === "string" && TAG_FORMATS.gtm.test(body.gtm) && body.gtm === cfg.ids.gtm ? body.gtm : null;
  const ga4 = (Array.isArray(body.ga4) ? body.ga4 : []).filter((x): x is string => typeof x === "string" && TAG_FORMATS.ga4.test(x) && x === cfg.ids.ga4).slice(0, 1);
  if (!gtm && !ga4.length) return new NextResponse(null, { status: 204 });
  const prev = ((await db().setting.findUnique({ where: { key: "tracking_seen" } }))?.value ?? {}) as TagsSeen;
  // Throttle repeat reports, but never drop one that confirms a tag not yet recorded as seen.
  const recent = (at?: string) => Date.now() - (Date.parse(at ?? "") || 0) < 10 * 60_000;
  const news = (gtm && !(prev.gtm?.id === gtm && recent(prev.gtm.at))) || (ga4.length && !(prev.ga4?.ids.includes(ga4[0]) && recent(prev.ga4.at)));
  if (!news) return new NextResponse(null, { status: 204 });
  const at = new Date().toISOString();
  const value: TagsSeen = { ...prev, ...(gtm ? { gtm: { id: gtm, at } } : {}), ...(ga4.length ? { ga4: { ids: ga4, at } } : {}) };
  await db().setting.upsert({ where: { key: "tracking_seen" }, create: { key: "tracking_seen", value: value as never }, update: { value: value as never } });
  return new NextResponse(null, { status: 204 });
}
