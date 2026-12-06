import { NextResponse, type NextRequest } from "next/server";
import { audit, currentUser } from "@/lib/auth/session";
import { can, type Role } from "@/lib/auth/permissions";
import { resolveRange } from "@/lib/analytics/range";
import { analyticsCsv, analyticsPdf, buildAnalyticsReport, isReportKind } from "@/lib/analytics/reports";

export async function GET(req: NextRequest) {
  const u = await currentUser();
  if (!u || !can(u.role as Role, "analytics.manage")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const q = req.nextUrl.searchParams;
  const kind = q.get("kind") ?? "";
  if (!isReportKind(kind)) return NextResponse.json({ error: "Unknown report" }, { status: 400 });
  const fmt = q.get("format") === "csv" ? "csv" : "pdf";
  const range = resolveRange({ range: q.get("range") ?? (q.get("from") && q.get("to") ? "custom" : undefined), from: q.get("from") ?? undefined, to: q.get("to") ?? undefined });
  const report = await buildAnalyticsReport(kind, range);
  await audit(u, "analytics.export", "AnalyticsReport", kind, { fmt, from: range.from, to: range.to });
  const headers = { "Content-Disposition": `attachment; filename="cognicsa-${kind}-${range.from}_${range.to}.${fmt}"`, "Cache-Control": "no-store" };
  if (fmt === "csv") return new NextResponse(analyticsCsv(report), { headers: { ...headers, "Content-Type": "text/csv; charset=utf-8" } });
  return new NextResponse(Buffer.from(await analyticsPdf(report)), { headers: { ...headers, "Content-Type": "application/pdf" } });
}
