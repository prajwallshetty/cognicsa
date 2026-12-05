"use server";

import { redirect } from "next/navigation";
import { audit, currentUser, destroySession } from "@/lib/auth/session";

export async function logout() {
  const u = await currentUser();
  await destroySession();
  if (u) await audit(u, "auth.logout");
  redirect("/admin/login");
}
