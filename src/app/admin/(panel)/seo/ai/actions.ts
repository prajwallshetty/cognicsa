"use server";

import { revalidatePath } from "next/cache";
import { audit } from "@/lib/auth/session";
import { guard, str, type Res } from "@/lib/admin-action";
import { credentialLabels, getSecret, recordTest, removeSecret, setSecret, type CredentialProvider } from "@/lib/credentials";
import { getAiSettings, isProvider, saveAiSettings, type AiRole } from "@/lib/integrations/ai/run";
import { testProvider, llmProviders, groqPreferred } from "@/lib/integrations/ai/providers";
import { testProviderKey } from "@/lib/seo/providers";
import { throttle } from "@/lib/services/system/throttle";

const PROVIDERS = Object.keys(credentialLabels) as CredentialProvider[];
const asProvider = (v: string) => { if (!PROVIDERS.includes(v as CredentialProvider)) throw new Error("Unknown provider."); return v as CredentialProvider; };

export async function saveKey(_p: Res, fd: FormData): Promise<Res> {
  return guard("settings.credentials", async (u) => {
    throttle(`key:${u.id}`, 12, 60_000);
    const provider = asProvider(str(fd, "provider"));
    if (provider === "google" || provider === "google_client") throw new Error("Use the Connect Google button under Integrations.");
    const key = str(fd, "key");
    if (key.length < 8) throw new Error("Enter the API key.");
    if (provider === "dataforseo" && !key.includes(":")) throw new Error("Enter DataForSEO credentials as login:password.");
    await setSecret(provider, key);
    await audit(u, "credential.save", "Credential", provider);
    let result = "Key saved (encrypted).";
    if (isProvider(provider)) {
      const t = await testProvider(provider, key);
      await recordTest(provider, t.ok, t.ok ? undefined : t.error, t.ok ? { models: t.models } : undefined);
      result += t.ok ? ` Connection test passed — ${t.models.length} models available.` : ` Connection test FAILED: ${t.error}`;
      // First Groq key with nothing configured yet: use Groq for every AI task so the engine works immediately.
      if (t.ok && provider === "groq") {
        const s = await getAiSettings();
        if (!s.defaultProvider && !Object.values(s.roles).some(Boolean)) {
          const model = groqPreferred.find((m) => t.models.includes(m)) ?? t.models[0];
          if (model) {
            await saveAiSettings({ ...s, defaultProvider: "groq", roles: { research: { provider: "groq", model }, writing: { provider: "groq", model }, audit: { provider: "groq", model } } });
            await audit(u, "ai.settings", undefined, undefined, { autoConfigured: "groq", model });
            result += ` Groq is now the default provider; all tasks use ${model} (change below).`;
          }
        }
      }
    } else {
      const t = await testProviderKey(provider as "dataforseo" | "tavily");
      await recordTest(provider, t.ok, t.ok ? undefined : t.error);
      result += t.ok ? " Connection test passed." : ` Connection test FAILED: ${t.error}`;
    }
    revalidatePath("/admin/settings/integrations"); revalidatePath("/admin/dashboard");
    return result;
  });
}

export async function testKey(_p: Res, fd: FormData): Promise<Res> {
  return guard("settings.credentials", async (u) => {
    throttle(`key:${u.id}`, 12, 60_000);
    const provider = asProvider(str(fd, "provider"));
    const key = await getSecret(provider);
    if (!key) throw new Error("No key saved for this provider (or it cannot be decrypted — has CREDENTIALS_ENCRYPTION_KEY changed?).");
    if (isProvider(provider)) {
      const t = await testProvider(provider, key);
      await recordTest(provider, t.ok, t.ok ? undefined : t.error, t.ok ? { models: t.models } : undefined);
      revalidatePath("/admin/settings/integrations"); revalidatePath("/admin/dashboard");
      if (!t.ok) throw new Error(t.error);
      return `Connected. ${t.models.length} models available.`;
    }
    const t = await testProviderKey(provider as "dataforseo" | "tavily");
    await recordTest(provider, t.ok, t.ok ? undefined : t.error);
    revalidatePath("/admin/settings/integrations"); revalidatePath("/admin/dashboard");
    if (!t.ok) throw new Error(t.error);
    return "Connected.";
  });
}

export async function removeKey(_p: Res, fd: FormData): Promise<Res> {
  return guard("settings.credentials", async (u) => {
    const provider = asProvider(str(fd, "provider"));
    await removeSecret(provider);
    await audit(u, "credential.remove", "Credential", provider);
    revalidatePath("/admin/settings/integrations"); revalidatePath("/admin/dashboard");
    return "Key removed.";
  });
}

const num = (fd: FormData, k: string) => { const v = str(fd, k); if (!v) return null; const n = Number(v); if (!Number.isFinite(n) || n < 0) throw new Error(`${k} must be a positive number.`); return n; };

export async function saveSettings(_p: Res, fd: FormData): Promise<Res> {
  return guard("settings.credentials", async (u) => {
    const s = await getAiSettings();
    const dp = str(fd, "defaultProvider");
    s.defaultProvider = dp && isProvider(dp) ? dp : null;
    for (const role of ["research", "writing", "audit"] as AiRole[]) {
      const prov = str(fd, `${role}Provider`), model = str(fd, `${role}Model`);
      s.roles[role] = prov && model && (llmProviders as string[]).includes(prov) ? { provider: prov as never, model } : null;
      s.maxTokens[role] = Math.min(32000, Math.max(256, num(fd, `${role}Tokens`) ?? s.maxTokens[role]));
    }
    s.monthlyLimitUsd = num(fd, "monthlyLimitUsd");
    s.monthlyTokenLimit = num(fd, "monthlyTokenLimit");
    const prices: typeof s.prices = {};
    for (const line of str(fd, "prices").split("\n")) {
      const m = line.trim().match(/^(\S+)\s+(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)$/);
      if (line.trim() && !m) throw new Error(`Price line not understood: "${line.trim()}". Use: model input_price output_price (USD per 1M tokens).`);
      if (m) prices[m[1]] = { in: Number(m[2]), out: Number(m[3]) };
    }
    s.prices = prices;
    await saveAiSettings(s);
    await audit(u, "ai.settings");
    revalidatePath("/admin/settings/integrations"); revalidatePath("/admin/dashboard");
    return "AI settings saved.";
  });
}
