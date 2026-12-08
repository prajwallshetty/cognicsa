import { NextResponse, type NextRequest } from "next/server";
import { audit, currentUser } from "@/lib/auth/session";
import { can, type Role } from "@/lib/auth/permissions";
import { db } from "@/lib/prisma";
import { reportCsv, reportPdf, type ReportData } from "@/lib/seo/reports";
import { isOps, opsCsv, opsPdf } from "@/lib/seo/ops-reports";

export async function GET(req: NextRequest, ctx: RouteContext<"/api/admin/reports/[id]">) {
  const u = await currentUser();
  if (!u || !can(u.role as Role, "seo.reports")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { id } = await ctx.params;
  const r = await db().report.findUnique({ where: { id } });
  if (!r) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const data = r.data as unknown as ReportData;
  const ops = isOps(r.data) ? r.data : null;
  const fmt = req.nextUrl.searchParams.get("format") === "csv" ? "csv" : "pdf";
  const name = `cognicsa-seo-${r.kind}-${r.periodFrom.toISOString().slice(0, 10)}_${r.periodTo.toISOString().slice(0, 10)}.${fmt}`;
  await audit(u, "report.download", "Report", id, { fmt });
  const headers = { "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" };
  if (ops) return fmt === "csv" ? new NextResponse(opsCsv(ops), { headers: { ...headers, "Content-Type": "text/csv; charset=utf-8" } }) : new NextResponse(Buffer.from(await opsPdf(ops)), { headers: { ...headers, "Content-Type": "application/pdf" } });
  if (fmt === "csv") return new NextResponse(reportCsv(data), { headers: { ...headers, "Content-Type": "text/csv; charset=utf-8" } });
  return new NextResponse(Buffer.from(await reportPdf(data)), { headers: { ...headers, "Content-Type": "application/pdf" } });
}
