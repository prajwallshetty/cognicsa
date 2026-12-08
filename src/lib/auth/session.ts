import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { db } from "@/lib/prisma";
import { can, type Capability, type Role } from "./permissions";

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;
const COOKIE = "academy_admin";
const TTL_MS = 1000 * 60 * 60 * 12;

export async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  const h = await scrypt(pw, salt, 64);
  return ["s1", salt.toString("base64"), h.toString("base64")].join("$");
}

export async function verifyPassword(pw: string, stored: string) {
  const [v, s, h] = stored.split("$");
  if (v !== "s1") return false;
  const calc = await scrypt(pw, Buffer.from(s, "base64"), 64);
  const want = Buffer.from(h, "base64");
  return calc.length === want.length && timingSafeEqual(calc, want);
}

const sha = (t: string) => createHash("sha256").update(t).digest("hex");

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + TTL_MS);
  await db().session.create({ data: { id: sha(token), userId, expiresAt } });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const t = jar.get(COOKIE)?.value;
  if (t) await db().session.deleteMany({ where: { id: sha(t) } });
  jar.set(COOKIE, "", { path: "/", maxAge: 0 });
}

/** Per-request memo (React `cache`): the layout and the page share one session lookup. Never shared across requests, so a revoked session is seen on the next request. */
export const currentUser = cache(async function currentUser() {
  const t = (await cookies()).get(COOKIE)?.value;
  if (!t) return null;
  const s = await db().session.findUnique({ where: { id: sha(t) }, include: { user: true } });
  if (!s || s.expiresAt < new Date() || !s.user.active) return null;
  return s.user;
});

export type AdminUser = NonNullable<Awaited<ReturnType<typeof currentUser>>>;

/** Gate for pages and server actions. Redirects to login when signed out; throws when the role lacks the capability. */
export async function requireUser(cap?: Capability): Promise<AdminUser> {
  const u = await currentUser();
  if (!u) redirect("/admin");
  if (cap && !can(u.role as Role, cap)) throw new Error("You do not have permission to do this.");
  return u;
}

/** Page-level gate: sends users without the capability back to the overview with a notice instead of an error page. */
export async function requirePage(cap: Capability): Promise<AdminUser> {
  const u = await requireUser();
  if (!can(u.role as Role, cap)) redirect(`/admin/dashboard?denied=1`);
  return u;
}

export async function audit(user: { id: string; email: string } | null, action: string, entity?: string, entityId?: string, meta?: object) {
  await db().auditLog.create({ data: { userId: user?.id, userEmail: user?.email, action, entity, entityId, meta: meta as never } });
}
