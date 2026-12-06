"use server";

import { revalidatePath } from "next/cache";
import { audit } from "@/lib/auth/session";
import { db } from "@/lib/prisma";
import { guard, str, type Res } from "@/lib/admin-action";
import { nextRun, workflows } from "@/lib/services/jobs/scheduler";
import { runJob, enqueue } from "@/lib/services/jobs/queue";

const done = () => revalidatePath("/admin/seo/automations");
const known = (k: string) => { if (!workflows.some((w) => w.key === k)) throw new Error("Unknown workflow."); return k; };

export async function saveAutomation(_p: Res, fd: FormData): Promise<Res> {
  return guard("settings.automation", async (u) => {
    const key = known(str(fd, "key"));
    const enabled = fd.get("enabled") === "on";
    const hour = Number(str(fd, "hour")), weekday = Number(str(fd, "weekday")), monthDay = Number(str(fd, "monthDay"));
    if (!(hour >= 0 && hour <= 23 && weekday >= 0 && weekday <= 6 && monthDay >= 1 && monthDay <= 28)) throw new Error("Invalid schedule.");
    const cadence = workflows.find((w) => w.key === key)!.cadence;
    await db().automation.update({ where: { key }, data: { enabled, hour, weekday, monthDay, nextRunAt: enabled ? nextRun({ cadence, hour, weekday, monthDay }) : null } });
    await audit(u, "automation.save", "Automation", key, { enabled });
    done();
    return enabled ? "Enabled." : "Disabled.";
  });
}

export async function runWorkflow(_p: Res, fd: FormData): Promise<Res> {
  return guard("settings.automation", async (u) => {
    const key = known(str(fd, "key"));
    const job = await enqueue(key, {}, { automation: key, maxAttempts: 3 });
    await runJob(job.id);
    const j = await db().job.findUniqueOrThrow({ where: { id: job.id } });
    await audit(u, "automation.run", "Job", job.id);
    done();
    if (j.status === "SUCCEEDED") return "Finished — see the log below.";
    throw new Error(`${j.lastError ?? "Failed"} (will retry automatically with backoff)`);
  });
}

export async function retryJob(_p: Res, fd: FormData): Promise<Res> {
  return guard("settings.automation", async (u) => {
    const id = str(fd, "id");
    await db().job.update({ where: { id }, data: { status: "QUEUED", attempts: 0, runAt: new Date(), lastError: null, finishedAt: null } });
    await audit(u, "job.retry", "Job", id);
    done();
    return "Queued for retry on the next scheduler tick.";
  });
}
