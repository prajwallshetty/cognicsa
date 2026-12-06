"use server";

import { redirect } from "next/navigation";
import { timingSafeEqual } from "node:crypto";
import { db } from "@/lib/prisma";
import { audit, createSession, hashPassword } from "@/lib/auth/session";
import type { Res } from "@/lib/admin-action";

export async function createFirstAdmin(_prev: Res, fd: FormData): Promise<Res> {
  if ((await db().user.count()) > 0) return { error: "Setup is already complete." };
  const expected = process.env.ADMIN_SETUP_TOKEN;
  if (!expected || expected.length < 16) return { error: "Set ADMIN_SETUP_TOKEN (16+ characters) on the server first." };
  const given = String(fd.get("token") ?? "");
  const a = Buffer.from(given), b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return { error: "Setup token is incorrect." };
  const name = String(fd.get("name") ?? "").trim(), email = String(fd.get("email") ?? "").trim().toLowerCase(), password = String(fd.get("password") ?? "");
  if (name.length < 2 || !/^\S+@\S+\.\S+$/.test(email)) return { error: "Enter your name and a valid email." };
  if (password.length < 12) return { error: "Password must be at least 12 characters." };
  const user = await db().user.create({ data: { name, email, role: "SUPER_ADMIN", passwordHash: await hashPassword(password) } });
  await createSession(user.id);
  await audit(user, "auth.setup", "User", user.id);
  redirect("/admin/dashboard");
}
