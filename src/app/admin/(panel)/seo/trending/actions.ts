"use server";

import { revalidatePath } from "next/cache";
import { audit } from "@/lib/auth/session";
import { db } from "@/lib/prisma";
import { guard, str, type Res } from "@/lib/admin-action";
import { queueNow } from "@/lib/services/jobs/run-now";
import { ensureAutomations, nextRun, workflows } from "@/lib/services/jobs/scheduler";
import { canonKey, normTerm } from "@/lib/seo/keyword-rules";
import { getBlogSettings, saveBlogSettings } from "@/lib/blog-engine/engine";
import { blogModes, categoryById, feeds, scoreKeys, sensitiveReason, type BlogMode } from "@/lib/blog-engine/rules";

const PATH = "/admin/seo/trending";
const done = (m: string) => { revalidatePath(PATH); return m; };

const RUNNABLE: Record<string, "content.generate" | "content.publish"> = {
  blog_discovery: "content.generate", blog_scoring: "content.generate", blog_research: "content.generate",
  blog_drafts: "content.generate", blog_weekly_report: "content.generate", blog_publish: "content.publish",
};

export async function runStep(_p: Res, fd: FormData): Promise<Res> {
  const type = str(fd, "type");
  return guard(RUNNABLE[type] ?? "content.publish", async (u) => {
    if (!RUNNABLE[type]) throw new Error("Unknown step.");
    const topicId = str(fd, "topicId");
    const message = await queueNow(type, { manual: true, ...(topicId ? { topicId } : {}) });
    await audit(u, "blog.run", "Job", undefined, { type, topicId: topicId || undefined });
    return done(message);
  });
}

export async function topicAction(_p: Res, fd: FormData): Promise<Res> {
  return guard("content.generate", async (u) => {
    const id = str(fd, "id"), action = str(fd, "action");
    const t = await db().blogTopic.findUniqueOrThrow({ where: { id } });
    if (action === "approve") {
      if (t.status !== "DISCOVERED") throw new Error("Only newly discovered topics can be approved.");
      await db().blogTopic.update({ where: { id }, data: { status: "APPROVED" } });
    } else if (action === "reject") {
      if (t.articleId) throw new Error("This topic has an article; reject the article instead.");
      await db().blogTopic.update({ where: { id }, data: { status: "REJECTED", note: str(fd, "note") || null } });
    } else if (action === "restore") {
      if (!["REJECTED", "ARCHIVED", "DUPLICATE", "FAILED"].includes(t.status)) throw new Error("Nothing to restore.");
      await db().blogTopic.update({ where: { id }, data: { status: t.research ? "RESEARCHED" : "DISCOVERED", duplicateOf: null, lastError: null } });
    } else throw new Error("Unknown action.");
    await audit(u, `blog.topic.${action}`, "BlogTopic", id);
    return done({ approve: "Approved for research.", reject: "Rejected. It can be restored.", restore: "Restored." }[action]!);
  });
}

export async function addTopicByHand(_p: Res, fd: FormData): Promise<Res> {
  return guard("content.generate", async (u) => {
    const title = str(fd, "title"), category = str(fd, "category");
    if (title.length < 12) throw new Error("Describe the topic in a few more words.");
    if (!categoryById(category)) throw new Error("Choose a category.");
    const key = canonKey(title);
    if (await db().blogTopic.findFirst({ where: { canonKey: key, status: { not: "DUPLICATE" } } })) throw new Error("That topic is already in the list.");
    const keyword = normTerm(str(fd, "keyword"));
    const t = await db().blogTopic.create({ data: { title: title.slice(0, 160), canonKey: key, category, discoverySource: "manual", primaryKeyword: keyword || null, intent: "informational", status: "APPROVED", sensitiveReason: sensitiveReason(`${title} ${keyword}`) } });
    await audit(u, "blog.topic.create", "BlogTopic", t.id);
    return done("Added and approved for research.");
  });
}

async function setSchedule(on: boolean) {
  await ensureAutomations();
  for (const w of workflows.filter((x) => x.key.startsWith("blog_"))) {
    const a = await db().automation.findUniqueOrThrow({ where: { key: w.key } });
    await db().automation.update({ where: { key: w.key }, data: { enabled: on, nextRunAt: on ? nextRun(a) : null } });
  }
}

export async function control(_p: Res, fd: FormData): Promise<Res> {
  return guard("settings.automation", async (u) => {
    const action = str(fd, "action");
    const s = await getBlogSettings();
    if (action === "pause") await saveBlogSettings({ ...s, paused: true });
    else if (action === "resume") await saveBlogSettings({ ...s, paused: false });
    else if (action === "schedule-on") { await saveBlogSettings({ ...s, paused: false }); await setSchedule(true); }
    else if (action === "schedule-off") await setSchedule(false);
    else throw new Error("Unknown action.");
    await audit(u, `blog.${action}`);
    return done({ pause: "Paused. Nothing runs or publishes on a schedule until you resume.", resume: "Resumed.", "schedule-on": "Daily schedule switched on.", "schedule-off": "Daily schedule switched off." }[action]!);
  });
}

export async function saveSettings(_p: Res, fd: FormData): Promise<Res> {
  return guard("settings.automation", async (u) => {
    const s = await getBlogSettings();
    const mode = str(fd, "mode") as BlogMode;
    if (!blogModes.includes(mode)) throw new Error("Choose a mode.");
    const autoPublish = fd.getAll("autoPublish").map(String);
    const on = new Set(fd.getAll("feed").map(String));
    const num = (k: string) => Number(str(fd, k));
    const next = {
      ...s, mode, autoPublish,
      minScore: num("minScore"), minQuality: num("minQuality"), newTopicsPerRun: num("newTopicsPerRun"), searchesPerRun: num("searchesPerRun"),
      researchPerRun: num("researchPerRun"), draftsPerRun: num("draftsPerRun"), maxAgeDays: num("maxAgeDays"),
      disabledFeeds: feeds.filter((f) => !on.has(f.name)).map((f) => f.name),
      weights: Object.fromEntries(scoreKeys.map((k) => [k, num(`w_${k}`)])) as typeof s.weights,
    };
    await saveBlogSettings(next);
    await audit(u, "blog.settings", undefined, undefined, { mode, autoPublish });
    return done("Saved.");
  });
}
