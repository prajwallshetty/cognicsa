import { NextResponse, type NextRequest } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    await requireUser("seo.view");
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const id = req.nextUrl.searchParams.get("id");
  const campaign = id
    ? await db().seoCampaign.findUnique({
        where: { id },
        include: {
          tasks: { orderBy: { stepOrder: "asc" } },
          logs: { orderBy: { createdAt: "desc" }, take: 40 },
          drafts: { orderBy: { createdAt: "desc" }, take: 30 },
        },
      })
    : await db().seoCampaign.findFirst({
        orderBy: { createdAt: "desc" },
        include: {
          tasks: { orderBy: { stepOrder: "asc" } },
          logs: { orderBy: { createdAt: "desc" }, take: 40 },
          drafts: { orderBy: { createdAt: "desc" }, take: 30 },
        },
      });

  if (!campaign) return NextResponse.json({ campaign: null });
  return NextResponse.json({ campaign });
}
