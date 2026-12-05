import { NextResponse, type NextRequest } from "next/server";
import { audit, currentUser } from "@/lib/auth/session";
import { can, type Role } from "@/lib/auth/permissions";
import { connectWithCode } from "@/lib/google/google";
import { absoluteUrl, basePath } from "@/lib/site";

export async function GET(req: NextRequest) {
  const back = (q: string) => {
    const r = NextResponse.redirect(absoluteUrl(`/admin/seo/integrations?${q}`));
    r.cookies.set("academy_google_state", "", { path: basePath || "/", maxAge: 0 });
    return r;
  };
  const u = await currentUser();
  if (!u || !can(u.role as Role, "settings.credentials")) return NextResponse.redirect(absoluteUrl("/admin/login"));
  const p = req.nextUrl.searchParams;
  if (p.get("error")) return back(`error=${encodeURIComponent(p.get("error")!)}`);
  const expected = req.cookies.get("academy_google_state")?.value;
  if (!expected || p.get("state") !== expected) return back("error=state-mismatch");
  const code = p.get("code");
  if (!code) return back("error=missing-code");
  try {
    await connectWithCode(code);
    await audit(u, "google.connect");
    return back("connected=1");
  } catch (e) {
    return back(`error=${encodeURIComponent(e instanceof Error ? e.message.slice(0, 200) : "failed")}`);
  }
}
