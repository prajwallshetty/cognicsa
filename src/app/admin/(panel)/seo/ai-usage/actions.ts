"use server";

import { revalidatePath } from "next/cache";
import { audit } from "@/lib/auth/session";
import { guard, str, type Res } from "@/lib/admin-action";
import { throttle } from "@/lib/services/system/throttle";
import { diagnose } from "@/lib/integrations/ai/diagnostics";
import { clearBlock, getBudgets, saveBudgets } from "@/lib/integrations/ai/quota";
import type { Budget } from "@/lib/integrations/ai/tasks";

const done = () => revalidatePath("/admin/seo/ai-usage");
const prov = (v: string) => { if (!["groq", "gemini", "tavily"].includes(v)) throw new Error("Unknown provider."); return v as "groq" | "gemini" | "tavily"; };

export async function runDiagnosis(_p: Res, fd: FormData): Promise<Res> {
  return guard("settings.credentials", async (u) => {
    throttle(`diag:${u.id}`, 6, 60_000);
    const provider = prov(str(fd, "provider"));
    const d = await diagnose(provider, { spendCredit: fd.get("spend") === "1" });
    await audit(u, "ai.diagnose", "Provider", provider, { ok: d.ok });
    done();
    if (!d.ok) throw new Error(d.steps.filter((s) => !s.ok).map((s) => `${s.name}: ${s.detail}`).join(" · "));
    return `${provider} passed ${d.steps.length} checks${d.spentTokens ? ` (${d.spentTokens} tokens used)` : ""}${d.spentCredits ? ` (${d.spentCredits} credit used)` : ""}.`;
  });
}

export async function resumeProvider(_p: Res, fd: FormData): Promise<Res> {
  return guard("settings.credentials", async (u) => { const p = prov(str(fd, "provider")); await clearBlock(p); await audit(u, "ai.resume", "Provider", p); done(); return "Pause cleared. If the provider is still limited, the next call will pause it again."; });
}

const num = (fd: FormData, name: string): number | null => {
  const raw = str(fd, name);
  if (!raw) return null;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0 || n > 1e9) throw new Error(`${name} must be a number from 0 to 1,000,000,000 (leave blank for no limit).`);
  return Math.round(n);
};

export async function saveBudgetAction(_p: Res, fd: FormData): Promise<Res> {
  return guard("settings.credentials", async (u) => {
    const b = await getBudgets();
    const p = prov(str(fd, "provider"));
    const next: Budget = { dailyRequests: num(fd, "dailyRequests"), monthlyRequests: num(fd, "monthlyRequests"), dailyTokens: num(fd, "dailyTokens"), monthlyTokens: num(fd, "monthlyTokens"), dailyCredits: num(fd, "dailyCredits"), monthlyCredits: num(fd, "monthlyCredits") };
    await saveBudgets({ ...b, [p]: next });
    await audit(u, "ai.budget", "Provider", p, next);
    done();
    return "Budget saved.";
  });
}
