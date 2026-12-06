"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/prisma";
import { guard, type Res } from "@/lib/admin-action";

export async function markRead(): Promise<Res> {
  return guard("seo.view", async () => { await db().notification.updateMany({ where: { read: false }, data: { read: true } }); revalidatePath("/admin/seo/activity"); return "Marked as read."; });
}
