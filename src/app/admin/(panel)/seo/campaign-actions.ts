"use server";

import { revalidatePath, updateTag } from "next/cache";
import { after } from "next/server";
import { audit } from "@/lib/auth/session";
import { db } from "@/lib/prisma";
import { guard, str, type Res } from "@/lib/admin-action";
import { enqueue, runJob } from "@/lib/services/jobs/queue";
import { cancelCampaign, pauseCampaign, startOrResumeCampaign } from "@/lib/seo/campaign-orchestrator";
import { getAutopilotConfig, saveAutopilotConfig } from "@/lib/seo/autopilot-config";

const refresh = () => {
  revalidatePath("/admin/seo");
  revalidatePath("/admin/seo/content");
  revalidatePath("/admin/seo/optimizer");
  revalidatePath("/admin/seo/links");
  revalidatePath("/admin/seo/keywords");
  revalidatePath("/admin/seo/reports");
  revalidatePath("/sitemap.xml");
};

export async function toggleAutomationAction(_p: Res, fd: FormData): Promise<Res> {
  return guard("settings.automation", async (u) => {
    const enable = str(fd, "enable") === "1";
    await saveAutopilotConfig(
      {
        enabled: enable,
        paused: false,
        ...(enable ? { emergencyStopped: false } : {}),
      },
      u.email,
    );
    await audit(u, enable ? "seo.autopilot.enable" : "seo.autopilot.disable", "Setting", "seo_autopilot");
    refresh();
    return enable
      ? "SEO Automation enabled. Runs automatically at 09:00 AM IST and 09:00 PM IST."
      : "SEO Automation disabled.";
  });
}

export async function toggleAutoPublishAction(_p: Res, fd: FormData): Promise<Res> {
  return guard("settings.automation", async (u) => {
    const autoPublish = str(fd, "autoPublish") === "1";
    await saveAutopilotConfig({ autoPublish }, u.email);
    await audit(u, autoPublish ? "seo.autopublish.enable" : "seo.autopublish.stop", "Setting", "seo_autopilot");
    refresh();
    return autoPublish
      ? "Automatic publishing enabled (quality-gated)."
      : "Automatic publishing stopped. Content will be generated safely without publishing live.";
  });
}

export async function emergencyStopAction(_p: Res, _fd: FormData): Promise<Res> {
  return guard("seo.view", async (u) => {
    await saveAutopilotConfig({ enabled: false, autoPublish: false, paused: true, emergencyStopped: true }, u.email);
    const active = await db().seoCampaign.findMany({
      where: { status: { in: ["RUNNING", "QUEUED"] } },
      select: { id: true },
    });
    for (const c of active) {
      await cancelCampaign(c.id, `EMERGENCY STOP (${u.email})`).catch(() => {});
    }
    await audit(u, "seo.autopilot.emergency_stop", "Setting", "seo_autopilot");
    refresh();
    return "EMERGENCY STOP activated: automation and automatic publishing are OFF.";
  });
}

export async function startAutomationAction(_p: Res, fd: FormData): Promise<Res> {
  return guard("seo.view", async (u) => {
    const cfg = await getAutopilotConfig();
    if (cfg.emergencyStopped) {
      await saveAutopilotConfig({ emergencyStopped: false, paused: false }, u.email);
    }
    const forceNew = str(fd, "forceNew") === "1";
    const result = await startOrResumeCampaign({ userEmail: u.email, forceNew });

    if (result.mode === "started" || result.mode === "resumed") {
      const job = await enqueue(
        "seo_campaign",
        { campaignId: result.campaignId },
        { maxAttempts: 1, priority: 2, dedupeKey: `seo_campaign:${result.campaignId}:${Date.now()}` },
      );
      after(() => runJob(job.id).catch(() => undefined));
      await audit(u, `seo.campaign.${result.mode}`, "SeoCampaign", result.campaignId);
    }

    refresh();
    return { ok: result.message, data: { campaignId: result.campaignId, mode: result.mode } };
  });
}

export async function pauseAutomationAction(_p: Res, fd: FormData): Promise<Res> {
  return guard("seo.view", async (u) => {
    const id = str(fd, "campaignId");
    await saveAutopilotConfig({ paused: true }, u.email);
    if (id) await pauseCampaign(id, u.email).catch(() => {});
    await audit(u, "seo.campaign.pause", "SeoCampaign", id || undefined);
    refresh();
    return "Automation paused safely.";
  });
}

export async function resumeAutomationAction(_p: Res, _fd: FormData): Promise<Res> {
  return guard("seo.view", async (u) => {
    await saveAutopilotConfig({ paused: false, emergencyStopped: false, enabled: true }, u.email);
    const result = await startOrResumeCampaign({ userEmail: u.email, forceNew: false });
    if (result.mode === "resumed") {
      const job = await enqueue(
        "seo_campaign",
        { campaignId: result.campaignId },
        { maxAttempts: 1, priority: 2, dedupeKey: `seo_campaign:${result.campaignId}:${Date.now()}` },
      );
      after(() => runJob(job.id).catch(() => undefined));
    }
    await audit(u, "seo.campaign.resume", "SeoCampaign", result.campaignId);
    refresh();
    return "Automation resumed.";
  });
}

export async function cancelAutomationAction(_p: Res, fd: FormData): Promise<Res> {
  return guard("seo.view", async (u) => {
    const id = str(fd, "campaignId");
    if (!id) throw new Error("Missing campaign ID.");
    await cancelCampaign(id, u.email);
    await audit(u, "seo.campaign.cancel", "SeoCampaign", id);
    refresh();
    return "Campaign cancelled.";
  });
}

/** One-click rollback for any automatically improved SEO page back to its saved previous version. */
export async function rollbackPageAction(_p: Res, fd: FormData): Promise<Res> {
  return guard("seo.optimizer", async (u) => {
    const path = str(fd, "path");
    if (!path) throw new Error("Missing page path.");
    const prev = await db().overrideRevision.findFirst({
      where: { path },
      orderBy: { createdAt: "desc" },
    });
    if (!prev || (!prev.title && !prev.description)) {
      await db().pageOverride.deleteMany({ where: { path } });
    } else {
      await db().pageOverride.upsert({
        where: { path },
        create: { path, title: prev.title, description: prev.description, updatedBy: `rollback:${u.email}` },
        update: { title: prev.title, description: prev.description, updatedBy: `rollback:${u.email}` },
      });
    }
    updateTag("seo-overrides");
    revalidatePath(path);
    await audit(u, "seo.override.rollback", "PageOverride", path);
    refresh();
    return `Rolled back ${path} to its previous SEO metadata.`;
  });
}

export async function saveAutopilotSettingsAction(_p: Res, fd: FormData): Promise<Res> {
  return guard("settings.automation", async (u) => {
    const qualityThreshold = Math.max(50, Math.min(95, Number(str(fd, "qualityThreshold")) || 70));
    const maxBlogsPerRun = Math.max(0, Math.min(3, Number(str(fd, "maxBlogsPerRun")) || 1));
    const maxPagesPerRun = Math.max(0, Math.min(2, Number(str(fd, "maxPagesPerRun")) || 1));
    await saveAutopilotConfig({ qualityThreshold, maxBlogsPerRun, maxPagesPerRun }, u.email);
    await audit(u, "seo.autopilot.settings", "Setting", "seo_autopilot", { qualityThreshold, maxBlogsPerRun, maxPagesPerRun });
    refresh();
    return `Saved autopilot settings (quality ≥ ${qualityThreshold}/100, ${maxBlogsPerRun} blog(s)/run, ${maxPagesPerRun} page improvement(s)/run).`;
  });
}
