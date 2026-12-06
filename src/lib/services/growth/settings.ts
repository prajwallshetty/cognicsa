import "server-only";
import { db } from "@/lib/prisma";
import { automationConfig } from "@/lib/services/system/automation-config";

export type Mode = 1 | 2 | 3;
export type Autonomy = {
  /** 1 = monitor & recommend · 2 = prepare automatically, humans approve · 3 = also execute explicitly allowed low-risk kinds */
  mode: Mode;
  /** Kinds Mode 3 may execute without a click. Only kinds in AUTO_ELIGIBLE are honoured. */
  autoKinds: string[];
  maxAutoPerDay: number;
  /** Cap on LLM calls per daily run (on top of the monthly spend/token limits). */
  maxLlmPerRun: number;
  newActionsPerRun: number;
  measureDays: number;
};

export const defaultAutonomy: Autonomy = { mode: 2, autoKinds: [], maxAutoPerDay: 5, maxLlmPerRun: 10, newActionsPerRun: 15, measureDays: 28 };

/**
 * Hard safety rules (not configurable): these kinds can never run without a human click, whatever the mode.
 * Publishing, URL changes, redirects, canonical changes, noindex changes and rewriting live articles are all human-only.
 */
export const NEVER_AUTO = new Set(["publish_article", "url_change", "redirect", "canonical_change", "noindex_change", "refresh_article", "cannibalisation", "technical"]);
/** The only kinds an administrator may opt in to Mode 3 automatic execution. */
export const AUTO_ELIGIBLE: { kind: string; label: string; risk: string }[] = [
  { kind: "apply_links", label: "Add internal links whose anchor text already appears on the page", risk: "Low — links only; removable" },
  { kind: "ctr_fix", label: "Start a title/description experiment on a page (not the home page; one per page per 28 days)", risk: "Medium — changes what appears in search results; reversible with rollback" },
];

export async function getAutonomy(): Promise<Autonomy> {
  const r = await db().setting.findUnique({ where: { key: "autonomy" } });
  const v = { ...defaultAutonomy, ...((r?.value as Partial<Autonomy>) ?? {}) };
  v.autoKinds = v.autoKinds.filter((k) => !NEVER_AUTO.has(k) && AUTO_ELIGIBLE.some((a) => a.kind === k));
  // SEO_AUTOMATION_MODE is a ceiling set by whoever runs the server: the admin's choice cannot exceed it.
  const ceiling = automationConfig().modeCeiling;
  if (ceiling && v.mode > ceiling) v.mode = ceiling;
  return v;
}
export async function saveAutonomy(a: Autonomy) {
  await db().setting.upsert({ where: { key: "autonomy" }, create: { key: "autonomy", value: a as never }, update: { value: a as never } });
}
export const modeLabels: Record<Mode, string> = { 1: "Monitor & recommend", 2: "Prepare automatically, humans approve", 3: "Restricted automatic execution" };
