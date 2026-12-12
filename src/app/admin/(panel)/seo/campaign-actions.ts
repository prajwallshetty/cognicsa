"use server";

import { revalidatePath, updateTag } from "next/cache";
import { after } from "next/server";
import { audit } from "@/lib/auth/session";
import { db } from "@/lib/prisma";
import { guard, str, type Res } from "@/lib/admin-action";
import { enqueue, runJob } from "@/lib/services/jobs/queue";
import { cancelCampaign, pauseCampaign, startOrResumeCampaign } from "@/lib/seo/campaign-orchestrator";
import { publishArticle } from "@/lib/seo/content";
import { contentHash } from "@/lib/blog-engine/rules";
import { announcePublished } from "@/lib/blog-engine/engine";
import { applyOverride } from "@/lib/seo/optimizer";

const refresh = () => {
  revalidatePath("/admin/seo");
  revalidatePath("/admin/seo/content");
  revalidatePath("/admin/seo/optimizer");
  revalidatePath("/admin/seo/links");
  revalidatePath("/admin/seo/keywords");
  revalidatePath("/admin/seo/reports");
};

export async function startAutomationAction(_p: Res, fd: FormData): Promise<Res> {
  return guard("seo.view", async (u) => {
    const forceNew = str(fd, "forceNew") === "1";
    const result = await startOrResumeCampaign({ userEmail: u.email, forceNew });

    if (result.mode === "started" || result.mode === "resumed") {
      const job = await enqueue(
        "seo_campaign",
        { campaignId: result.campaignId },
        { maxAttempts: 1, priority: 2, dedupeKey: `seo_campaign:${result.campaignId}:${Date.now()}` },
      );
      // Execute immediately in the background after responding so closing the browser does not interrupt it.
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
    if (!id) throw new Error("Missing campaign ID.");
    await pauseCampaign(id, u.email);
    await audit(u, "seo.campaign.pause", "SeoCampaign", id);
    refresh();
    return "Pause requested. The campaign will stop safely after the current stage completes.";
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

export async function approveDraftAction(_p: Res, fd: FormData): Promise<Res> {
  return guard("content.publish", async (u) => {
    const id = str(fd, "id");
    const a = await db().article.findUniqueOrThrow({ where: { id } });
    if (!["DRAFT", "IN_REVIEW"].includes(a.status)) throw new Error("Only draft or in-review articles can be approved.");
    await db().article.update({
      where: { id },
      data: { status: "APPROVED", reviewedBy: u.name, approvedHash: contentHash(a) },
    });
    await db().seoCampaignDraft.updateMany({ where: { articleId: id }, data: { approvalStatus: "APPROVED" } });
    await audit(u, "article.approve", "Article", id);
    refresh();
    return `Approved "${a.title}".`;
  });
}

export async function publishDraftAction(_p: Res, fd: FormData): Promise<Res> {
  return guard("content.publish", async (u) => {
    const id = str(fd, "id");
    const a = await db().article.findUniqueOrThrow({ where: { id } });
    if (!["IN_REVIEW", "APPROVED"].includes(a.status)) throw new Error("Only in-review or approved articles can be published.");
    const q = a.qualityReport as { passed?: boolean } | null;
    if (q && q.passed === false && str(fd, "override") !== "1") {
      throw new Error("This draft failed automated quality checks. Open it in the editor to review and fix issues first.");
    }
    await publishArticle(id, u.name);
    if (a.source === "AI") await announcePublished(a.slug).catch(() => {});
    await db().seoCampaignDraft.updateMany({
      where: { articleId: id },
      data: { approvalStatus: "PUBLISHED", publishedUrl: `/blog/${a.slug}` },
    });
    updateTag("posts");
    updateTag("links");
    await audit(u, "article.publish", "Article", id);
    refresh();
    return `Published "${a.title}" at /blog/${a.slug}.`;
  });
}

export async function rejectDraftAction(_p: Res, fd: FormData): Promise<Res> {
  return guard("content.publish", async (u) => {
    const id = str(fd, "id");
    const note = str(fd, "note") || "Rejected from SEO Engine review queue.";
    await db().article.update({
      where: { id },
      data: { status: "REJECTED", rejectionNote: note, approvedHash: null, scheduledFor: null },
    });
    await db().seoCampaignDraft.updateMany({ where: { articleId: id }, data: { approvalStatus: "REJECTED" } });
    await audit(u, "article.reject", "Article", id);
    refresh();
    return "Draft rejected.";
  });
}

export async function batchApproveAction(_p: Res, fd: FormData): Promise<Res> {
  return guard("content.publish", async (u) => {
    const articleIds = fd.getAll("articleIds").map(String).filter(Boolean);
    const proposalIds = fd.getAll("proposalIds").map(String).filter(Boolean);

    let approvedArticles = 0;
    let appliedProposals = 0;

    for (const id of articleIds) {
      const a = await db().article.findUnique({ where: { id } });
      if (!a || !["DRAFT", "IN_REVIEW"].includes(a.status)) continue;
      const q = a.qualityReport as { passed?: boolean } | null;
      if (q?.passed === false) continue; // Never batch-approve drafts that failed quality checks
      await db().article.update({
        where: { id },
        data: { status: "APPROVED", reviewedBy: u.name, approvedHash: contentHash(a) },
      });
      await db().seoCampaignDraft.updateMany({ where: { articleId: id }, data: { approvalStatus: "APPROVED" } });
      approvedArticles++;
    }

    for (const id of proposalIds) {
      const p = await db().seoProposal.findUnique({ where: { id } });
      if (!p || p.status !== "PENDING" || (p.field !== "title" && p.field !== "description")) continue;
      await applyOverride(p.path, { [p.field]: p.proposed }, u.email);
      await db().seoProposal.update({ where: { id }, data: { status: "APPLIED", decidedBy: u.email, decidedAt: new Date() } });
      await db().seoCampaignDraft.updateMany({ where: { proposalId: id }, data: { approvalStatus: "PUBLISHED", publishedUrl: p.path } });
      appliedProposals++;
    }

    if (appliedProposals > 0) updateTag("seo-overrides");
    await audit(u, "seo.batch_approve", "SeoCampaign", undefined, { approvedArticles, appliedProposals });
    refresh();
    return `Approved ${approvedArticles} draft(s) and applied ${appliedProposals} SEO metadata fix(es).`;
  });
}

export async function saveQuickSettingsAction(_p: Res, fd: FormData): Promise<Res> {
  return guard("settings.automation", async (u) => {
    const weeklyDrafts = Math.max(0, Math.min(10, Number(str(fd, "weeklyDrafts")) || 2));
    const cur = await db().setting.findUnique({ where: { key: "seo" } });
    const prev = (cur?.value as Record<string, unknown> | undefined) ?? {};
    await db().setting.upsert({
      where: { key: "seo" },
      create: { key: "seo", value: { ...prev, weeklyDrafts } as never },
      update: { value: { ...prev, weeklyDrafts } as never },
    });
    await audit(u, "seo.settings.quick_update", "Setting", "seo", { weeklyDrafts });
    refresh();
    return `Saved weekly AI draft cap (${weeklyDrafts}/week).`;
  });
}
