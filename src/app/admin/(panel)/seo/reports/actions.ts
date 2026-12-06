"use server";

import { revalidatePath } from "next/cache";
import { audit } from "@/lib/auth/session";
import { db } from "@/lib/prisma";
import { guard, str, type Res } from "@/lib/admin-action";
import { buildReport } from "@/lib/seo/reports";

export async function createReport(_p: Res, fd: FormData): Promise<Res> {
  return guard("seo.reports", async (u) => {
    const from = new Date(`${str(fd, "from")}T00:00:00Z`), to = new Date(`${str(fd, "to")}T23:59:59Z`);
    if (Number.isNaN(+from) || Number.isNaN(+to) || from >= to) throw new Error("Choose a valid date range.");
    if (to.getTime() - from.getTime() > 366 * 86_400_000) throw new Error("Maximum range is one year.");
    const data = await buildReport(from, to);
    await db().report.create({ data: { kind: "custom", periodFrom: from, periodTo: to, data: data as never, createdBy: u.email } });
    await audit(u, "report.create");
    revalidatePath("/admin/seo/reports");
    return "Report generated.";
  });
}
