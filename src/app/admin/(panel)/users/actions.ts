"use server";

import { revalidatePath } from "next/cache";
import { audit, hashPassword } from "@/lib/auth/session";
import { db } from "@/lib/prisma";
import { guard, str, type Res } from "@/lib/admin-action";
import { roleLabels } from "@/lib/auth/permissions";

const roleOf = (v: string) => { if (!(v in roleLabels)) throw new Error("Invalid role."); return v as keyof typeof roleLabels; };
const done = () => revalidatePath("/admin/users");

export async function createUser(_p: Res, fd: FormData): Promise<Res> {
  return guard("settings.users", async (u) => {
    const email = str(fd, "email").toLowerCase(), name = str(fd, "name"), password = String(fd.get("password") ?? "");
    if (!/^\S+@\S+\.\S+$/.test(email) || name.length < 2) throw new Error("Enter a name and valid email.");
    if (password.length < 12) throw new Error("Password must be at least 12 characters.");
    if (await db().user.findUnique({ where: { email } })) throw new Error("A user with that email already exists.");
    const created = await db().user.create({ data: { email, name, role: roleOf(str(fd, "role")), passwordHash: await hashPassword(password) } });
    await audit(u, "user.create", "User", created.id);
    done();
    return "User created.";
  });
}

export async function updateUser(_p: Res, fd: FormData): Promise<Res> {
  return guard("settings.users", async (u) => {
    const id = str(fd, "id");
    const role = roleOf(str(fd, "role")), active = fd.get("active") === "on";
    if (id === u.id && (role !== "SUPER_ADMIN" || !active)) throw new Error("You cannot demote or deactivate yourself.");
    const pw = String(fd.get("password") ?? "");
    if (pw && pw.length < 12) throw new Error("New password must be at least 12 characters.");
    await db().user.update({ where: { id }, data: { role, active, ...(pw ? { passwordHash: await hashPassword(pw) } : {}) } });
    if (!active || pw) await db().session.deleteMany({ where: { userId: id } });
    await audit(u, "user.update", "User", id, { role, active, passwordReset: Boolean(pw) });
    done();
    return "Saved.";
  });
}
