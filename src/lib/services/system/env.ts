import "server-only";
import { db, hasDb } from "@/lib/prisma";
import { credentialStatus } from "@/lib/credentials";
import { encryptionConfigured } from "@/lib/crypto";
import { googleClient } from "@/lib/integrations/google/google";

/**
 * Catalogue of the settings this application actually reads. Values are never returned: only whether they are set and whether they look valid.
 * Environment variables belong to the hosting environment (or .env). Saving them in the database would not change the running process,
 * so this page reports and validates them but cannot write them.
 */
type Check = { ok: boolean; detail: string };
type Spec = { name: string; group: string; need: "required" | "required for feature" | "optional"; purpose: string; secret: boolean; build?: boolean; how: string; validate?: (v: string) => Check | Promise<Check> };
const url = (v: string): Check => { try { const u = new URL(v); return { ok: /^https?:$/.test(u.protocol), detail: /^https?:$/.test(u.protocol) ? `Valid URL (${u.protocol}//${u.host})` : "Must start with http:// or https://" }; } catch { return { ok: false, detail: "Not a valid URL" }; } };
const intIn = (min: number, max: number) => (v: string): Check => { const n = Number(v.trim()); const ok = Number.isInteger(n) && n >= min && n <= max; return { ok, detail: ok ? `Valid (${n})` : `Must be a whole number from ${min} to ${max}; ignored until fixed` }; };
const numIn = (min: number, max: number) => (v: string): Check => { const n = Number(v.trim()); const ok = Number.isFinite(n) && n >= min && n <= max; return { ok, detail: ok ? `Valid (${n})` : `Must be a number from ${min} to ${max}; ignored until fixed` }; };
const oneOf = (vals: string[]) => (v: string): Check => { const ok = vals.includes(v.trim().toUpperCase()) || vals.includes(v.trim().toLowerCase()); return { ok, detail: ok ? `Valid (${v.trim()})` : `Must be one of: ${vals.join(", ")}` }; };
const minLen = (n: number) => (v: string): Check => ({ ok: v.length >= n, detail: v.length >= n ? `Length OK (${n}+ characters)` : `Too short: needs ${n}+ characters` });

export const envSpecs: Spec[] = [
  { name: "DATABASE_URL", group: "Database", need: "required", purpose: "PostgreSQL connection string used by Prisma and the job runner.", secret: true, how: "Set in the hosting provider's environment, e.g. postgresql://user:password@host:5432/db?sslmode=verify-full, then restart. Run `npm run db:migrate` (non-destructive).", validate: (v) => (/^postgres(ql)?:\/\//.test(v) ? { ok: true, detail: "PostgreSQL URL format" } : { ok: false, detail: "Must start with postgresql://" }) },
  { name: "DIRECT_URL", group: "Database", need: "optional", purpose: "Direct (non-pooled) PostgreSQL connection used only by the Prisma CLI for migrations. Set it when DATABASE_URL goes through a pooler (PgBouncer, Supabase/Neon pooling). The application itself always uses DATABASE_URL.", secret: true, how: "Same database as DATABASE_URL, without the pooler (e.g. port 5432 instead of 6543). Leave empty when DATABASE_URL is already direct.", validate: (v) => (/^postgres(ql)?:\/\//.test(v) ? { ok: true, detail: "PostgreSQL URL format" } : { ok: false, detail: "Must start with postgresql://" }) },
  { name: "CREDENTIALS_ENCRYPTION_KEY", group: "Security", need: "required", purpose: "Encrypts stored API keys and the Google refresh token (AES-256-GCM). Also keys the repeat-enquiry hash.", secret: true, how: "Generate with `openssl rand -base64 32`. Never change it after saving credentials: they could no longer be decrypted.", validate: async (v) => { if (v.length < 32) return { ok: false, detail: "Needs 32+ characters" }; try { const rows = await credentialStatus(); const stored = rows.filter((r) => r.connected); if (!stored.length) return { ok: true, detail: "Length OK (no stored credentials to decrypt yet)" }; const { getSecret } = await import("@/lib/credentials"); const r = await getSecret(stored[0].provider); return r ? { ok: true, detail: "Length OK and a stored credential decrypts correctly" } : { ok: false, detail: "A stored credential could not be decrypted — was the key changed?" }; } catch { return { ok: false, detail: "Could not verify against stored credentials" }; } } },
  { name: "ADMIN_PASSKEY", group: "Security", need: "required", purpose: "6-digit passkey that signs in to /admin (no email or username).", secret: true, how: "Exactly 6 digits. Keep it private; change it in the environment and restart to rotate.", validate: (v) => (/^\d{6}$/.test(v) ? { ok: true, detail: "6 digits" } : { ok: false, detail: "Must be exactly 6 digits" }) },
  { name: "CRON_SECRET", group: "Automation", need: "required for feature", purpose: "Authorises the scheduler endpoint /api/cron/tick, so automations run on the server without a browser open.", secret: true, how: "Random 16+ character string. Have your host's cron call /api/cron/tick with `Authorization: Bearer <value>` every minute.", validate: minLen(16) },
  { name: "SEO_AUTOMATION_ENABLED", group: "Automation", need: "optional", purpose: "Kill switch for scheduled automations. false = the scheduler does nothing (manual \"Run now\" still works). Default true.", secret: false, how: "true or false. Takes effect on the next scheduler tick (no rebuild).", validate: (v) => ({ ok: /^(true|false|1|0|yes|no|on|off)$/i.test(v.trim()), detail: /^(true|false|1|0|yes|no|on|off)$/i.test(v.trim()) ? `Valid (${v.trim()})` : "Must be true or false" }) },
  { name: "SEO_AUTOMATION_INTERVAL_MINUTES", group: "Automation", need: "optional", purpose: "Minimum minutes between scheduler ticks that do work, however often cron calls /api/cron/tick. Unset = every call does work.", secret: false, how: "Whole minutes, 1–1440 (e.g. 30).", validate: intIn(1, 1440) },
  { name: "SEO_AUTOMATION_MODE", group: "Automation", need: "optional", purpose: "Highest autonomy mode administrators may select: MANUAL (recommend only), HYBRID (prepare, humans approve) or AUTONOMOUS (restricted automatic execution). A higher mode chosen in the admin is capped to this.", secret: false, how: "MANUAL, HYBRID or AUTONOMOUS.", validate: oneOf(["MANUAL", "HYBRID", "AUTONOMOUS", "RECOMMEND", "AUTO", "1", "2", "3"]) },
  { name: "SEO_MAX_CONCURRENT_JOBS", group: "Job limits", need: "optional", purpose: "Jobs running at the same time, across all workers. Default 2.", secret: false, how: "Whole number 1–20.", validate: intIn(1, 20) },
  { name: "SEO_MAX_RETRIES", group: "Job limits", need: "optional", purpose: "Retries after a failed attempt (attempts = retries + 1), with backoff. Default 2.", secret: false, how: "Whole number 0–10.", validate: intIn(0, 10) },
  { name: "SEO_JOB_TIMEOUT_SECONDS", group: "Job limits", need: "optional", purpose: "An attempt running longer than this fails and is retried. Default 900. Note: a serverless cron request may be cut off earlier by the host (the route allows 300 s).", secret: false, how: "Whole seconds 30–86400.", validate: intIn(30, 86_400) },
  { name: "SEO_DAILY_TOKEN_LIMIT", group: "AI limits", need: "optional", purpose: "AI tokens (input + output, all providers) per UTC day. AI calls are refused once reached.", secret: false, how: "Whole number, e.g. 100000.", validate: intIn(1, 1e10) },
  { name: "SEO_MONTHLY_BUDGET_USD", group: "AI limits", need: "optional", purpose: "AI spend per calendar month. The stricter of this and the AI Control Centre limit applies. Only models with a price entered in the AI Control Centre are counted.", secret: false, how: "Dollars, e.g. 50.", validate: numIn(0, 1e7) },
  { name: "SEO_MAX_DRAFTS_PER_WEEK", group: "AI limits", need: "optional", purpose: "AI article drafts per rolling 7 days, scheduled or started by hand. Caps the weekly-drafts setting in the admin.", secret: false, how: "Whole number 0–100 (0 = no AI drafts).", validate: intIn(0, 100) },
  { name: "NEXT_PUBLIC_SITE_URL", group: "Site", need: "required", purpose: "Canonical origin for metadata, sitemap and links.", secret: false, build: true, how: "e.g. https://academy.cognicsa.com. Build-time value: rebuild after changing.", validate: url },
  { name: "GOOGLE_CLIENT_ID", group: "Google", need: "optional", purpose: "Google OAuth client ID. May instead be saved (encrypted) under Settings → Integrations.", secret: false, how: "Google Cloud Console → Credentials → OAuth client (Web application).", validate: (v) => ({ ok: /\.apps\.googleusercontent\.com$/.test(v), detail: /\.apps\.googleusercontent\.com$/.test(v) ? "Looks like a Google client ID" : "Does not end in .apps.googleusercontent.com" }) },
  { name: "GOOGLE_CLIENT_SECRET", group: "Google", need: "optional", purpose: "Google OAuth client secret (or save it under Settings → Integrations).", secret: true, how: "Same OAuth client as above.", validate: minLen(8) },
  { name: "GOOGLE_REDIRECT_URI", group: "Google", need: "optional", purpose: "Overrides the OAuth redirect URI (default <site>/api/google/callback). Must match the console exactly.", secret: false, how: "Register this URI in Google Cloud Console.", validate: url },
  { name: "PAGESPEED_API_KEY", group: "Performance", need: "optional", purpose: "Google PageSpeed Insights API key. Without it the API still works within a small keyless quota; with it, scheduled Core Web Vitals scans are reliable.", secret: true, how: "Google Cloud Console → APIs & Services → enable \"PageSpeed Insights API\" → Credentials → API key. Restrict the key to that API.", validate: minLen(20) },
  { name: "NEXT_PUBLIC_META_PIXEL_ID", group: "Analytics", need: "optional", purpose: "Meta Pixel ID, loaded after consent. The server cannot verify a Pixel; use Meta's Pixel Helper or Events Manager.", secret: false, build: true, how: "Digits only, build-time. If set, do not also add a Meta Pixel tag inside GTM.", validate: (v) => ({ ok: /^\d{6,20}$/.test(v), detail: /^\d{6,20}$/.test(v) ? "Valid format" : "Digits only (6–20)" }) },
  { name: "NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION", group: "Site", need: "optional", purpose: "Search Console HTML-tag verification token, written into the site's <meta> tags.", secret: false, build: true, how: "The content value of Google's verification meta tag, build-time. Not needed for a DNS-verified domain property.", validate: minLen(10) },
  { name: "AUDIT_BASE_URL", group: "Site", need: "optional", purpose: "Origin the site crawler and integration audit fetch. Defaults to NEXT_PUBLIC_SITE_URL. Use it to audit a staging deployment.", secret: false, how: "e.g. https://staging.example.com", validate: url },
  { name: "AUDIT_ROBOTS_URL", group: "Site", need: "optional", purpose: "Where the audit reads robots.txt. Defaults to <site>/robots.txt.", secret: false, how: "Full URL of robots.txt.", validate: url },
  { name: "GROQ_API_KEY", group: "AI", need: "optional", purpose: "Groq API key supplied by the environment. It takes precedence over a key saved in the admin panel.", secret: true, how: "Create at console.groq.com. Server-only: never exposed to the browser.", validate: minLen(20) },
  { name: "TAVILY_API_KEY", group: "AI", need: "optional", purpose: "Tavily (web research) API key supplied by the environment. It takes precedence over a key saved in the admin panel.", secret: true, how: "Create at app.tavily.com. Server-only: never exposed to the browser.", validate: minLen(10) },
  { name: "GEMINI_API_KEY", group: "AI", need: "optional", purpose: "Gemini API key supplied by the environment. It takes precedence over a key saved in the admin panel.", secret: true, how: "Create in Google AI Studio. Server-only.", validate: minLen(20) },
  { name: "GROQ_BASE_URL", group: "Provider endpoints", need: "optional", purpose: "Overrides the provider's API origin. For tests and gateways only; leave unset in production.", secret: false, how: "Default https://api.groq.com/openai/v1", validate: url },
  { name: "OPENAI_BASE_URL", group: "Provider endpoints", need: "optional", purpose: "Overrides the provider's API origin. For tests and gateways only; leave unset in production.", secret: false, how: "Default https://api.openai.com/v1", validate: url },
  { name: "ANTHROPIC_BASE_URL", group: "Provider endpoints", need: "optional", purpose: "Overrides the provider's API origin. For tests and gateways only; leave unset in production.", secret: false, how: "Default https://api.anthropic.com", validate: url },
  { name: "GEMINI_BASE_URL", group: "Provider endpoints", need: "optional", purpose: "Overrides the provider's API origin. For tests and gateways only; leave unset in production.", secret: false, how: "Default https://generativelanguage.googleapis.com", validate: url },
  { name: "TAVILY_BASE_URL", group: "Provider endpoints", need: "optional", purpose: "Overrides the provider's API origin. For tests and gateways only; leave unset in production.", secret: false, how: "Default https://api.tavily.com", validate: url },
  { name: "DATAFORSEO_BASE_URL", group: "Provider endpoints", need: "optional", purpose: "Overrides the provider's API origin. For tests and gateways only; leave unset in production.", secret: false, how: "Default https://api.dataforseo.com", validate: url },
  { name: "PAGESPEED_BASE_URL", group: "Provider endpoints", need: "optional", purpose: "Overrides the provider's API origin. For tests and gateways only; leave unset in production.", secret: false, how: "Default https://www.googleapis.com", validate: url },
  { name: "NEXT_PUBLIC_GA4_ID", group: "Analytics", need: "optional", purpose: "GA4 measurement ID loaded after consent. Ignored by the site when NEXT_PUBLIC_GTM_ID is set (GA4 must then be configured inside the GTM container, so nothing is counted twice). Reporting property is chosen in Integrations.", secret: false, build: true, how: "G-XXXXXXXXXX, build-time.", validate: (v) => ({ ok: /^G-[A-Z0-9]{6,}$/.test(v), detail: /^G-[A-Z0-9]{6,}$/.test(v) ? "Valid format" : "Expected G-XXXXXXXXXX" }) },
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
  { name: "ADMIN_ACCESS_CODE_HASH", why: "Not used: the admin panel signs in with the 6-digit ADMIN_PASSKEY." },
  { name: "ENCRYPTION_KEY", why: "The variable is called CREDENTIALS_ENCRYPTION_KEY." },
  { name: "OPENAI_API_KEY / ANTHROPIC_API_KEY", why: "Not read from the environment. Enter these keys under Settings → Integrations; they are stored encrypted. (Only GROQ_API_KEY, GEMINI_API_KEY and TAVILY_API_KEY can be supplied through the environment.)" },
  { name: "GA4_PROPERTY_ID", why: "Selected under Settings → Integrations after connecting Google, and stored in the database." },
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
    const set = v !== undefined && v !== "";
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
