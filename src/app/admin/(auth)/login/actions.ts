"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { db } from "@/lib/prisma";
import { audit, createSession, hashPassword, verifyPassword } from "@/lib/auth/session";
import type { Res } from "@/lib/admin-action";

const DUMMY = hashPassword("dummy-password-for-timing");
const WINDOW_MS = 15 * 60_000;
const MAX_PER_EMAIL = 8, MAX_PER_IP = 25;

export async function login(_prev: Res, fd: FormData): Promise<Res> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  const password = String(fd.get("password") ?? "");
  const h = await headers();
  const ip = (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "local").trim().slice(0, 64);
  // Durable throttling: failures are stored in Postgres, so a restart or a second instance cannot reset the counter.
  const since = new Date(Date.now() - WINDOW_MS);
  const [byEmail, byIp] = await Promise.all([
    db().loginAttempt.count({ where: { email, success: false, createdAt: { gte: since } } }),
    db().loginAttempt.count({ where: { ip, success: false, createdAt: { gte: since } } }),
  ]);
  if (byEmail >= MAX_PER_EMAIL || byIp >= MAX_PER_IP) return { error: "Too many attempts. Try again in a few minutes." };

  const user = await db().user.findUnique({ where: { email } });
  const ok = user && user.active ? await verifyPassword(password, user.passwordHash) : (await verifyPassword(password, await DUMMY), false);
  await db().loginAttempt.create({ data: { email, ip, success: Boolean(user && ok) } });
  if (!user || !ok) return { error: "Incorrect email or password." };
  void db().loginAttempt.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 30 * 86_400_000) } } }).catch(() => {});
  await db().user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await createSession(user.id);
  await audit(user, "auth.login");
  redirect("/admin/dashboard");
}
