"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { timingSafeEqual } from "node:crypto";
import { db } from "@/lib/prisma";
import { audit, createSession, hashPassword } from "@/lib/auth/session";
import type { Res } from "@/lib/admin-action";

const WINDOW_MS = 15 * 60_000;
const MAX_PER_KEY = 8, MAX_PER_IP = 25;
/** Attempts are recorded under this label (there is no email any more). */
const KEY = "passkey";

/**
 * Sign in with the 6-digit ADMIN_PASSKEY from the server environment: no email, no username.
 * Signs in as the one Super Admin account, which is created on first use.
 */
export async function login(_prev: Res, fd: FormData): Promise<Res> {
  const expected = process.env.ADMIN_PASSKEY?.trim() ?? "";
  if (!/^\d{6}$/.test(expected)) return { error: "Set ADMIN_PASSKEY (exactly 6 digits) in the server environment first." };

  const given = String(fd.get("passkey") ?? "").trim();
  const h = await headers();
  const ip = (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "local").trim().slice(0, 64);

  // Durable throttling in Postgres. A 6-digit code is guessable, so wrong guesses are limited hard.
  const since = new Date(Date.now() - WINDOW_MS);
  const [byKey, byIp] = await Promise.all([
    db().loginAttempt.count({ where: { email: KEY, success: false, createdAt: { gte: since } } }),
    db().loginAttempt.count({ where: { ip, success: false, createdAt: { gte: since } } }),
  ]);
  if (byKey >= MAX_PER_KEY || byIp >= MAX_PER_IP) return { error: "Too many attempts. Try again in a few minutes." };

  const a = Buffer.from(given), b = Buffer.from(expected);
  const ok = a.length === b.length && timingSafeEqual(a, b);
  await db().loginAttempt.create({ data: { email: KEY, ip, success: ok } });
  if (!ok) return { error: "Incorrect passkey." };

  void db().loginAttempt.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 30 * 86_400_000) } } }).catch(() => {});
  const user =
    (await db().user.findFirst({ where: { role: "SUPER_ADMIN", active: true }, orderBy: { createdAt: "asc" } })) ??
    (await db().user.create({ data: { name: "Admin", email: "admin@cognicsa.local", role: "SUPER_ADMIN", passwordHash: await hashPassword(crypto.randomUUID() + crypto.randomUUID()) } }));
  await db().user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await createSession(user.id);
  await audit(user, "auth.login");
  redirect("/admin/dashboard");
}
