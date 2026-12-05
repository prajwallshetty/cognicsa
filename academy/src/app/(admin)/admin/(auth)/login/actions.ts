"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { audit, createSession, hashPassword, verifyPassword } from "@/lib/auth/session";
import type { Res } from "@/lib/admin-action";

const hits = new Map<string, number[]>();
const DUMMY = hashPassword("dummy-password-for-timing");

export async function login(_prev: Res, fd: FormData): Promise<Res> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const password = String(fd.get("password") ?? "");
  const h = await headers();
  const key = `${h.get("x-forwarded-for")?.split(",")[0] ?? "local"}|${email}`;
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < 15 * 60_000);
  if (recent.length >= 8) return { error: "Too many attempts. Try again in a few minutes." };
  hits.set(key, [...recent, now]);

  const user = await db().user.findUnique({ where: { email } });
  const ok = user && user.active ? await verifyPassword(password, user.passwordHash) : (await verifyPassword(password, await DUMMY), false);
  if (!user || !ok) return { error: "Incorrect email or password." };
  hits.delete(key);
  await db().user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await createSession(user.id);
  await audit(user, "auth.login");
  redirect("/admin/seo");
}
