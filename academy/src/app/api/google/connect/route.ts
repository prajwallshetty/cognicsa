import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { currentUser } from "@/lib/auth/session";
import { can, type Role } from "@/lib/auth/permissions";
import { authUrl, googleConfigured } from "@/lib/google/google";
import { absoluteUrl, basePath } from "@/lib/site";

export async function GET() {
  const u = await currentUser();
  if (!u || !can(u.role as Role, "settings.credentials")) return NextResponse.redirect(absoluteUrl("/admin"));
  if (!(await googleConfigured())) return NextResponse.redirect(absoluteUrl("/admin/settings/integrations?error=not-configured"));
  const state = randomBytes(24).toString("base64url");
  const res = NextResponse.redirect(await authUrl(state));
  res.cookies.set("academy_google_state", state, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: basePath || "/", maxAge: 600 });
  return res;
}
