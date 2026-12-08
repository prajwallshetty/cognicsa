import { currentUser, audit } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { submissionsCsv } from "@/lib/cms/forms";

/** CSV export of submissions. Requires the submissions capability; the download is audited. Formula-injection is neutralised in csvCell. */
export async function GET(req: Request) {
  const u = await currentUser();
  if (!u || !can(u.role, "cms.submissions")) return new Response("Not allowed", { status: 403 });
  const sp = new URL(req.url).searchParams;
  const csv = await submissionsCsv({ status: sp.get("status") || undefined, formId: sp.get("form") || undefined });
  await audit(u, "cms.submissions.export", "CmsSubmission");
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="submissions-${new Date().toISOString().slice(0, 10)}.csv"`, "Cache-Control": "no-store" } });
}
