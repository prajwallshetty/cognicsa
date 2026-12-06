import "server-only";
import { db } from "@/lib/prisma";
import { decrypt, encrypt } from "@/lib/crypto";

export type CredentialProvider = "groq" | "openai" | "anthropic" | "gemini" | "google" | "google_client" | "dataforseo" | "tavily";

export const credentialLabels: Record<CredentialProvider, string> = {
  groq: "Groq",
  openai: "OpenAI",
  anthropic: "Claude (Anthropic)",
  gemini: "Gemini (Google AI)",
  google: "Google (Search Console + GA4)",
  google_client: "Google OAuth client (ID + secret)",
  dataforseo: "DataForSEO (keyword volume & difficulty)",
  tavily: "Tavily (web research)",
};

/** Decrypted secret, server-side only. Never pass this to a client component. */
/** Keys that may also be supplied through the environment instead of the admin panel (the environment wins). */
const envKeys: Partial<Record<CredentialProvider, string>> = { groq: "GROQ_API_KEY", gemini: "GEMINI_API_KEY" };

export async function getSecret(provider: CredentialProvider): Promise<string | null> {
  const fromEnv = envKeys[provider] && process.env[envKeys[provider]!]?.trim();
  if (fromEnv) return fromEnv;
  const row = await db().credential.findUnique({ where: { provider } });
  if (!row) return null;
  try {
    return decrypt(row.ciphertext);
  } catch {
    return null;
  }
}

export async function setSecret(provider: CredentialProvider, secret: string, meta?: object) {
  const existing = await db().credential.findUnique({ where: { provider } });
  const merged = { ...((existing?.meta as object) ?? {}), ...(meta ?? {}), last4: secret.slice(-4), savedAt: new Date().toISOString() };
  await db().credential.upsert({
    where: { provider },
    create: { provider, ciphertext: encrypt(secret), meta: merged },
    update: { ciphertext: encrypt(secret), meta: merged, lastTestAt: null, lastTestOk: null, lastError: null },
  });
}

export async function removeSecret(provider: CredentialProvider) {
  await db().credential.deleteMany({ where: { provider } });
}

export async function recordTest(provider: CredentialProvider, ok: boolean, error?: string, metaPatch?: object) {
  const row = await db().credential.findUnique({ where: { provider } });
  if (!row) return;
  await db().credential.update({
    where: { provider },
    data: { lastTestAt: new Date(), lastTestOk: ok, lastError: ok ? null : (error ?? "Failed").slice(0, 500), meta: { ...((row.meta as object) ?? {}), ...(metaPatch ?? {}) } },
  });
}

/** Safe-to-render status of every credential (no secret material). */
export async function credentialStatus() {
  const rows = await db().credential.findMany();
  const by = new Map(rows.map((r) => [r.provider, r]));
  return (Object.keys(credentialLabels) as CredentialProvider[]).map((p) => {
    const r = by.get(p);
    const meta = (r?.meta ?? {}) as { last4?: string; models?: string[] } & Record<string, unknown>;
    return { provider: p, label: credentialLabels[p], connected: Boolean(r), last4: meta.last4 ?? null, models: meta.models ?? [], lastTestAt: r?.lastTestAt ?? null, lastTestOk: r?.lastTestOk ?? null, lastError: r?.lastError ?? null, meta };
  });
}
