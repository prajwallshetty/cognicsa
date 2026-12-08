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
const envKeys: Partial<Record<CredentialProvider, string>> = { groq: "GROQ_API_KEY", gemini: "GEMINI_API_KEY", tavily: "TAVILY_API_KEY" };
export const envHas = (p: CredentialProvider) => Boolean(envKeys[p] && process.env[envKeys[p]!]?.trim());

/** Test results for keys supplied through the environment (there is no Credential row to hold them). */
type EnvMeta = Record<string, { lastTestAt?: string; lastTestOk?: boolean; lastError?: string | null; models?: string[] }>;
async function envMeta(): Promise<EnvMeta> {
  return ((await db().setting.findUnique({ where: { key: "env_credentials" } }))?.value ?? {}) as EnvMeta;
}

/** Models the provider itself listed when the key was last tested. Empty until a connection test has succeeded. */
export async function liveModelsFor(provider: CredentialProvider): Promise<string[]> {
  const row = await db().credential.findUnique({ where: { provider }, select: { meta: true } });
  const fromRow = (row?.meta as { models?: string[] } | null)?.models;
  if (fromRow?.length) return fromRow;
  return (await envMeta())[provider]?.models ?? [];
}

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
  if (!row) {
    if (!envHas(provider)) return;
    const all = await envMeta();
    const next = { ...all, [provider]: { ...(all[provider] ?? {}), lastTestAt: new Date().toISOString(), lastTestOk: ok, lastError: ok ? null : (error ?? "Failed").slice(0, 500), ...((metaPatch as { models?: string[] } | undefined)?.models ? { models: (metaPatch as { models: string[] }).models } : {}) } };
    await db().setting.upsert({ where: { key: "env_credentials" }, create: { key: "env_credentials", value: next as never }, update: { value: next as never } });
    return;
  }
  await db().credential.update({
    where: { provider },
    data: { lastTestAt: new Date(), lastTestOk: ok, lastError: ok ? null : (error ?? "Failed").slice(0, 500), meta: { ...((row.meta as object) ?? {}), ...(metaPatch ?? {}) } },
  });
}

/** Safe-to-render status of every credential (no secret material). */
export async function credentialStatus() {
  const rows = await db().credential.findMany();
  const by = new Map(rows.map((r) => [r.provider, r]));
  const env = await envMeta();
  return (Object.keys(credentialLabels) as CredentialProvider[]).map((p) => {
    const r = by.get(p);
    const fromEnv = !r && envHas(p);
    const e = fromEnv ? env[p] : undefined;
    const meta = (r?.meta ?? {}) as { last4?: string; models?: string[] } & Record<string, unknown>;
    return {
      provider: p, label: credentialLabels[p], connected: Boolean(r) || fromEnv, source: (r ? "database" : fromEnv ? "environment" : null) as "database" | "environment" | null,
      last4: meta.last4 ?? null, models: meta.models ?? e?.models ?? [],
      lastTestAt: r?.lastTestAt ?? (e?.lastTestAt ? new Date(e.lastTestAt) : null), lastTestOk: r?.lastTestOk ?? e?.lastTestOk ?? null, lastError: r?.lastError ?? e?.lastError ?? null, meta,
    };
  });
}
