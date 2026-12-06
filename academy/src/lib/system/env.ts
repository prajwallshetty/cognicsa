import "server-only";
import { db, hasDb } from "@/lib/db";
import { credentialStatus } from "@/lib/credentials";
import { encryptionConfigured } from "@/lib/crypto";
import { googleClient } from "@/lib/google/google";

/**
 * Catalogue of the settings this application actually reads. Values are never returned: only whether they are set and whether they look valid.
 * Environment variables belong to the hosting environment (or .env). Saving them in the database would not change the running process,
 * so this page reports and validates them but cannot write them.
 */
type Check = { ok: boolean; detail: string };
type Spec = { name: string; group: string; need: "required" | "required for feature" | "optional"; purpose: string; secret: boolean; build?: boolean; how: string; validate?: (v: string) => Check | Promise<Check> };
const url = (v: string): Check => { try { const u = new URL(v); return { ok: /^https?:$/.test(u.protocol), detail: /^https?:$/.test(u.protocol) ? `Valid URL (${u.protocol}//${u.host})` : "Must start with http:// or https://" }; } catch { return { ok: false, detail: "Not a valid URL" }; } };
const minLen = (n: number) => (v: string): Check => ({ ok: v.length >= n, detail: v.length >= n ? `Length OK (${n}+ characters)` : `Too short: needs ${n}+ characters` });

export const envSpecs: Spec[] = [
  { name: "DATABASE_URL", group: "Database", need: "required", purpose: "PostgreSQL connection string used by Prisma and the job runner.", secret: true, how: "Set in the hosting provider's environment, e.g. postgresql://user:password@host:5432/db?sslmode=require, then restart. Run `npm run db:migrate` (non-destructive).", validate: (v) => (/^postgres(ql)?:\/\//.test(v) ? { ok: true, detail: "PostgreSQL URL format" } : { ok: false, detail: "Must start with postgresql://" }) },
  { name: "CREDENTIALS_ENCRYPTION_KEY", group: "Security", need: "required", purpose: "Encrypts stored API keys and the Google refresh token (AES-256-GCM). Also keys the repeat-enquiry hash.", secret: true, how: "Generate with `openssl rand -base64 32`. Never change it after saving credentials: they could no longer be decrypted.", validate: async (v) => { if (v.length < 32) return { ok: false, detail: "Needs 32+ characters" }; try { const rows = await credentialStatus(); const stored = rows.filter((r) => r.connected); if (!stored.length) return { ok: true, detail: "Length OK (no stored credentials to decrypt yet)" }; const { getSecret } = await import("@/lib/credentials"); const r = await getSecret(stored[0].provider); return r ? { ok: true, detail: "Length OK and a stored credential decrypts correctly" } : { ok: false, detail: "A stored credential could not be decrypted — was the key changed?" }; } catch { return { ok: false, detail: "Could not verify against stored credentials" }; } } },
  { name: "ADMIN_SETUP_TOKEN", group: "Security", need: "optional", purpose: "One-time token for creating the first Super Admin at /admin/setup. Remove it after setup.", secret: true, how: "Any random string of 16+ characters; remove after the first administrator exists.", validate: minLen(16) },
  { name: "CRON_SECRET", group: "Automation", need: "required for feature", purpose: "Authorises the scheduler endpoint /api/cron/tick, so automations run on the server without a browser open.", secret: true, how: "Random 16+ character string. Have your host's cron call /api/cron/tick with `Authorization: Bearer <value>` every minute.", validate: minLen(16) },
  { name: "NEXT_PUBLIC_SITE_URL", group: "Site", need: "required", purpose: "Canonical origin for metadata, sitemap and links.", secret: false, build: true, how: "e.g. https://academy.cognicsa.com. Build-time value: rebuild after changing.", validate: url },
  { name: "NEXT_PUBLIC_BASE_PATH", group: "Site", need: "optional", purpose: "Path the app is mounted at (default /academy). Use an empty value when serving from a subdomain root.", secret: false, build: true, how: "Build-time value: rebuild after changing.", validate: (v) => ({ ok: v === "" || v.startsWith("/"), detail: v === "" ? "Mounted at the root" : v.startsWith("/") ? `Mounted at ${v}` : "Must be empty or start with /" }) },
  { name: "GOOGLE_CLIENT_ID", group: "Google", need: "optional", purpose: "Google OAuth client ID. May instead be saved (encrypted) under Settings → Integrations.", secret: false, how: "Google Cloud Console → Credentials → OAuth client (Web application).", validate: (v) => ({ ok: /\.apps\.googleusercontent\.com$/.test(v), detail: /\.apps\.googleusercontent\.com$/.test(v) ? "Looks like a Google client ID" : "Does not end in .apps.googleusercontent.com" }) },
  { name: "GOOGLE_CLIENT_SECRET", group: "Google", need: "optional", purpose: "Google OAuth client secret (or save it under Settings → Integrations).", secret: true, how: "Same OAuth client as above.", validate: minLen(8) },
  { name: "GOOGLE_REDIRECT_URI", group: "Google", need: "optional", purpose: "Overrides the OAuth redirect URI (default <site>/api/google/callback). Must match the console exactly.", secret: false, how: "Register this URI in Google Cloud Console.", validate: url },
  { name: "NEXT_PUBLIC_GA4_ID", group: "Analytics", need: "optional", purpose: "GA4 measurement ID loaded after consent. Reporting property is chosen in Integrations.", secret: false, build: true, how: "G-XXXXXXXXXX, build-time.", validate: (v) => ({ ok: /^G-[A-Z0-9]{6,}$/.test(v), detail: /^G-[A-Z0-9]{6,}$/.test(v) ? "Valid format" : "Expected G-XXXXXXXXXX" }) },
  { name: "NEXT_PUBLIC_GTM_ID", group: "Analytics", need: "optional", purpose: "Google Tag Manager container (preferred over GA4 ID).", secret: false, build: true, how: "GTM-XXXXXXX, build-time.", validate: (v) => ({ ok: /^GTM-[A-Z0-9]+$/.test(v), detail: /^GTM-[A-Z0-9]+$/.test(v) ? "Valid format" : "Expected GTM-XXXXXXX" }) },
  { name: "NEXT_PUBLIC_WHATSAPP_NUMBER", group: "Enquiries", need: "optional", purpose: "WhatsApp button number, digits only with country code.", secret: false, build: true, how: "e.g. 919876543210, build-time. Use a verified number.", validate: (v) => ({ ok: /^\d{10,15}$/.test(v), detail: /^\d{10,15}$/.test(v) ? "Valid format" : "Digits only, 10–15 long" }) },
  { name: "ENQUIRY_WEBHOOK_URL", group: "Enquiries", need: "optional", purpose: "Where enquiry forms are delivered (CRM/Sheets/Zapier). One delivery method is required for forms to work.", secret: true, how: "HTTPS URL that accepts a JSON POST.", validate: url },
  { name: "RESEND_API_KEY", group: "Email", need: "optional", purpose: "Sends enquiry and job-failure e-mails through Resend.", secret: true, how: "Create in the Resend dashboard; also set ENQUIRY_TO_EMAIL / ENQUIRY_FROM_EMAIL and NOTIFY_EMAIL_TO.", validate: (v) => ({ ok: /^re_/.test(v), detail: /^re_/.test(v) ? "Looks like a Resend key" : "Resend keys start with re_" }) },
  { name: "ENQUIRY_TO_EMAIL", group: "Email", need: "optional", purpose: "Recipient for enquiry e-mails.", secret: false, how: "A monitored mailbox.", validate: (v) => ({ ok: /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v), detail: /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) ? "Valid e-mail" : "Not an e-mail address" }) },
  { name: "NOTIFY_EMAIL_TO", group: "Email", need: "optional", purpose: "Recipient for automation failure alerts.", secret: false, how: "A monitored mailbox (needs RESEND_API_KEY) — or set NOTIFY_WEBHOOK_URL.", validate: (v) => ({ ok: /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v), detail: /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) ? "Valid e-mail" : "Not an e-mail address" }) },
  { name: "NOTIFY_WEBHOOK_URL", group: "Alerts", need: "optional", purpose: "Receives automation failure alerts as JSON (Slack-compatible).", secret: true, how: "HTTPS webhook URL.", validate: url },
];

/** Provider keys are not environment variables in this application: they are entered in the admin panel and stored encrypted. */
export const managedSecrets = ["openai", "anthropic", "gemini", "groq", "dataforseo", "tavily", "google_client", "google"] as const;

/** Names people commonly expect, with what this application uses instead. */
export const notUsed: { name: string; why: string }[] = [
  { name: "AUTH_SECRET", why: "Not needed: sessions are random tokens whose SHA-256 hash is stored in PostgreSQL." },
  { name: "ADMIN_ACCESS_CODE_HASH", why: "Not used: administrators are database accounts with scrypt-hashed passwords, created at /admin/setup." },
  { name: "ENCRYPTION_KEY", why: "The variable is called CREDENTIALS_ENCRYPTION_KEY." },
  { name: "OPENAI_API_KEY / ANTHROPIC_API_KEY / GEMINI_API_KEY", why: "Not read from the environment. Enter keys under Settings → Integrations; they are stored encrypted." },
  { name: "GA4_PROPERTY_ID", why: "Selected under Settings → Integrations after connecting Google, and stored in the database." },
  { name: "DIRECT_URL", why: "Not used: Prisma connects with DATABASE_URL only." },
];

export type EnvRow = { name: string; group: string; need: Spec["need"]; purpose: string; how: string; build: boolean; set: boolean; where: string; valid: boolean | null; detail: string; lastCheck: { ok: boolean; detail: string; at: string } | null; display: string | null };
export type EnvReport = { rows: EnvRow[]; managed: { provider: string; label: string; configured: boolean; last4: string | null; ok: boolean | null; at: string | null; error: string | null }[]; googleClientSource: string | null; ready: { requiredMissing: string[] } };

type Stored = Record<string, { ok: boolean; detail: string; at: string }>;
const KEY = "env_validation";

export async function envReport(opts: { validate?: boolean } = {}): Promise<EnvReport> {
  const stored: Stored = hasDb ? (((await db().setting.findUnique({ where: { key: KEY } }).catch(() => null))?.value as Stored | undefined) ?? {}) : {};
  const next: Stored = { ...stored };
  const rows: EnvRow[] = [];
  for (const s of envSpecs) {
    const v = process.env[s.name];
    const set = v !== undefined && v !== "" || (s.name === "NEXT_PUBLIC_BASE_PATH" && v === "");
    let valid: boolean | null = null, detail = set ? "Set" : "Missing";
    if (set && s.validate && (opts.validate ?? false)) { const r = await s.validate(v ?? ""); valid = r.ok; detail = r.detail; next[s.name] = { ok: r.ok, detail: r.detail, at: new Date().toISOString() }; }
    else if (!set && opts.validate) delete next[s.name];
    rows.push({ name: s.name, group: s.group, need: s.need, purpose: s.purpose, how: s.how, build: Boolean(s.build), set, where: set ? "Process environment" : "—", valid, detail, lastCheck: next[s.name] ?? null, display: set && !s.secret && s.name !== "GOOGLE_CLIENT_ID" ? (v === "" ? "(empty)" : v!) : null });
  }
  if (opts.validate && hasDb) await db().setting.upsert({ where: { key: KEY }, create: { key: KEY, value: next }, update: { value: next } }).catch(() => {});
  const creds = hasDb ? await credentialStatus().catch(() => []) : [];
  const gc = await googleClient().catch(() => null);
  const requiredMissing = rows.filter((r) => r.need === "required" && !r.set).map((r) => r.name);
  if (!encryptionConfigured() && !requiredMissing.includes("CREDENTIALS_ENCRYPTION_KEY")) requiredMissing.push("CREDENTIALS_ENCRYPTION_KEY");
  return {
    rows,
    managed: creds.filter((c) => (managedSecrets as readonly string[]).includes(c.provider)).map((c) => ({ provider: c.provider, label: c.label, configured: c.connected, last4: c.last4, ok: c.lastTestOk, at: c.lastTestAt?.toISOString() ?? null, error: c.lastError })),
    googleClientSource: gc?.source ?? null,
    ready: { requiredMissing },
  };
}
