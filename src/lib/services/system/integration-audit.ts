import "server-only";
import { db } from "@/lib/prisma";
import { credentialStatus, getSecret, recordTest } from "@/lib/credentials";
import { googleAccessCheck, googleClient, googleMeta, hasSitemapWriteScope, listProperties, sitemapSnapshot } from "@/lib/integrations/google/google";
import { isProvider } from "@/lib/integrations/ai/run";
import { testProvider } from "@/lib/integrations/ai/providers";
import { testProviderKey } from "@/lib/seo/providers";
import { auditBase } from "@/lib/seo/audit";
import { site } from "@/lib/site";
import { dbHealth } from "./health";
import { automationConfig } from "./automation-config";

/**
 * Integration audit. Every status is backed by evidence gathered here (a live API/database call, or a stored result with its time).
 * A variable merely being set never counts as "verified".
 *
 *   verified          a real call succeeded (or real data arrived) and nothing has failed since
 *   configured        set up, but nothing could prove it works yet
 *   partial           works in part (e.g. connected, but no property chosen)
 *   not_implemented   the feature does not exist in this website
 *   failing           a real call failed: the error is shown
 *   needs_credentials a key, or an authorisation by a person, is missing
 */
export type AuditStatus = "verified" | "configured" | "partial" | "not_implemented" | "failing" | "needs_credentials";
export type AuditRow = { key: string; name: string; status: AuditStatus; api: string; lastSuccess: string | null; lastError: string | null; missing: string[]; action: string };
export type AuditReport = { at: string; rows: AuditRow[] };

export const statusLabels: Record<AuditStatus, string> = {
  verified: "Connected and verified", configured: "Configured, not verified", partial: "Partially implemented",
  not_implemented: "Not implemented", failing: "Failing or misconfigured", needs_credentials: "Requires credentials or authorization",
};

const KEY = "integration_audit";
export async function lastAuditReport(): Promise<AuditReport | null> {
  const r = await db().setting.findUnique({ where: { key: KEY } });
  return (r?.value as AuditReport | undefined) ?? null;
}

const msg = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 300);
const iso = (d?: Date | string | null) => (d ? new Date(d).toISOString() : null);

type Extra = Partial<Pick<AuditRow, "lastSuccess" | "lastError" | "missing" | "action">>;
const mk = (key: string, name: string, status: AuditStatus, api: string, x: Extra = {}): AuditRow => ({ key, name, status, api, lastSuccess: x.lastSuccess ?? null, lastError: x.lastError ?? null, missing: x.missing ?? [], action: x.action ?? "None." });

async function httpCheck(url: string) {
  const res = await fetch(url, { signal: AbortSignal.timeout(20_000), headers: { "User-Agent": "CognicsaSeoAudit/1.0" } });
  return { ok: res.ok, status: res.status, text: res.ok ? await res.text() : "" };
}

/** Runs every check now (live calls where credentials allow), stores the report with its time and returns it. */
export async function runIntegrationAudit(): Promise<AuditReport> {
  const now = new Date().toISOString();
  const rows: AuditRow[] = [];
  const safe = async (key: string, name: string, fn: () => Promise<AuditRow | AuditRow[]>) => {
    try { const r = await fn(); rows.push(...(Array.isArray(r) ? r : [r])); } catch (e) { rows.push(mk(key, name, "failing", "The check itself failed.", { lastError: msg(e), action: "Open the Integrations page and re-test." })); }
  };

  // --- Database
  await safe("database", "PostgreSQL + Prisma", async () => {
    const h = await dbHealth();
    if (!h.configured) return mk("database", "PostgreSQL + Prisma", "needs_credentials", "No connection attempted.", { missing: ["DATABASE_URL"], action: "Set DATABASE_URL in the hosting environment, restart, then run `npm run db:migrate`." });
    if (!h.postgres?.ok || !h.prisma?.ok) return mk("database", "PostgreSQL + Prisma", "failing", "Connection or query failed.", { lastError: (h.postgres && !h.postgres.ok ? h.postgres.error : h.prisma?.error) ?? "Unknown error", action: "Check DATABASE_URL, network access and SSL settings." });
    const m = h.postgres.migrations;
    if (m && (m.failed.length || m.pending?.length)) return mk("database", "PostgreSQL + Prisma", "partial", `Connected (${h.postgres.latencyMs} ms) but migrations are not up to date.`, { lastSuccess: now, lastError: m.failed.length ? `Failed migrations: ${m.failed.join(", ")}` : `Pending: ${m.pending?.join(", ")}`, action: "Run `npm run db:migrate` (applies only new migrations)." });
    return mk("database", "PostgreSQL + Prisma", "verified", `Live query OK, ${h.postgres.latencyMs} ms. Migrations current.`, { lastSuccess: now });
  });

  // --- Google (OAuth, Search Console, GA4) — one token refresh and one property listing shared by the rows below
  const client = await googleClient().catch(() => null);
  const creds = await credentialStatus().catch(() => []);
  const gcred = creds.find((c) => c.provider === "google");
  const meta = await googleMeta().catch(() => ({} as Awaited<ReturnType<typeof googleMeta>>));
  const connected = Boolean(gcred?.connected);
  let tokenOk = false, tokenErr: string | null = null;
  if (client && connected) {
    try { await googleAccessCheck(); tokenOk = true; await recordTest("google", true); } catch (e) { tokenErr = msg(e); await recordTest("google", false, tokenErr).catch(() => {}); }
  }
  await safe("google_oauth", "Google OAuth", async () => {
    if (!client) return mk("google_oauth", "Google OAuth", "needs_credentials", "No OAuth client.", { missing: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET (or save the client under Settings → Integrations)"], action: "Create an OAuth 2.0 Web client in Google Cloud Console; register the redirect URI shown on the Integrations page." });
    if (!connected) return mk("google_oauth", "Google OAuth", "needs_credentials", "OAuth client present; no Google account has authorised access.", { missing: ["Google account authorisation"], action: "A person must click “Connect Google” under Settings → Integrations and approve the consent screen." });
    if (!tokenOk) return mk("google_oauth", "Google OAuth", "failing", "Refresh-token exchange failed.", { lastError: tokenErr, action: "Disconnect and reconnect Google. If the OAuth app is in Testing mode, refresh tokens expire after 7 days: publish the app." });
    return mk("google_oauth", "Google OAuth", "verified", `Refresh token exchanged for an access token${meta.email ? ` (${meta.email})` : ""}.`, { lastSuccess: now });
  });

  let sites: Awaited<ReturnType<typeof listProperties>> | null = null, listErr: string | null = null;
  if (tokenOk) { try { sites = await listProperties(); } catch (e) { listErr = msg(e); } }
  const ints = await db().integration.findMany().catch(() => []);
  const gscInt = ints.find((i) => i.key === "gsc"), ga4Int = ints.find((i) => i.key === "ga4");

  await safe("gsc", "Google Search Console", async () => {
    if (!connected) return mk("gsc", "Google Search Console", "needs_credentials", "Google is not connected.", { missing: ["Google authorisation"], action: "Connect Google first." });
    if (!tokenOk) return mk("gsc", "Google Search Console", "failing", "Cannot reach Google.", { lastError: tokenErr, action: "Fix the Google connection first." });
    if (sites?.sitesError) return mk("gsc", "Google Search Console", "failing", "Property listing failed.", { lastError: sites.sitesError, action: "Check that the Search Console API access was granted on the consent screen." });
    if (!meta.gscSite) return mk("gsc", "Google Search Console", "partial", `Connected; ${sites?.sites.length ?? 0} propert${sites?.sites.length === 1 ? "y" : "ies"} available, none selected.`, { missing: ["Selected property"], action: "Choose the property under Settings → Integrations." });
    const found = sites?.sites.find((s) => s.siteUrl === meta.gscSite);
    if (!found) return mk("gsc", "Google Search Console", "failing", `The selected property ${meta.gscSite} is not accessible to this Google account.`, { action: "Select a property this account owns, or reconnect with the right account." });
    if (gscInt?.lastError) return mk("gsc", "Google Search Console", "failing", `Property accessible (${found.permissionLevel}); the last data sync failed.`, { lastSuccess: iso(gscInt.lastSyncAt), lastError: gscInt.lastError, action: "Run a sync from the SEO Engine and read the error." });
    if (!gscInt?.lastSyncAt) return mk("gsc", "Google Search Console", "configured", `Property accessible (${found.permissionLevel}); no data sync has completed yet.`, { action: "Run “Synchronise Search Console data” once." });
    return mk("gsc", "Google Search Console", "verified", `Property accessible (${found.permissionLevel}); data sync succeeded.`, { lastSuccess: iso(gscInt.lastSyncAt) });
  });

  await safe("ga4", "Google Analytics 4 (Data API)", async () => {
    if (!connected) return mk("ga4", "Google Analytics 4 (Data API)", "needs_credentials", "Google is not connected.", { missing: ["Google authorisation"], action: "Connect Google first." });
    if (!tokenOk) return mk("ga4", "Google Analytics 4 (Data API)", "failing", "Cannot reach Google.", { lastError: tokenErr, action: "Fix the Google connection first." });
    if (sites?.propertiesError) return mk("ga4", "Google Analytics 4 (Data API)", "failing", "Property listing failed.", { lastError: sites.propertiesError, action: "Enable the Google Analytics Admin API and Data API in the Cloud project, and grant analytics access on the consent screen." });
    if (!meta.ga4Property) return mk("ga4", "Google Analytics 4 (Data API)", "partial", `Connected; ${sites?.properties.length ?? 0} GA4 propert${sites?.properties.length === 1 ? "y" : "ies"} available, none selected.`, { missing: ["Selected GA4 property"], action: "Choose the property under Settings → Integrations." });
    if (!sites?.properties.some((p) => p.property === meta.ga4Property)) return mk("ga4", "Google Analytics 4 (Data API)", "failing", `The selected property ${meta.ga4Property} is not accessible to this account.`, { action: "Select an accessible GA4 property." });
    if (ga4Int?.lastError) return mk("ga4", "Google Analytics 4 (Data API)", "failing", "Property accessible; the last data sync failed.", { lastSuccess: iso(ga4Int.lastSyncAt), lastError: ga4Int.lastError, action: "Run a GA4 sync and read the error." });
    if (!ga4Int?.lastSyncAt) return mk("ga4", "Google Analytics 4 (Data API)", "configured", "Property accessible; no data sync has completed yet.", { action: "Run “Synchronise GA4 data” once." });
    return mk("ga4", "Google Analytics 4 (Data API)", "verified", "Property accessible; data sync succeeded.", { lastSuccess: iso(ga4Int.lastSyncAt) });
  });

  await safe("gsc_sitemaps", "Search Console sitemap submission", async () => {
    if (!meta.gscSite || !tokenOk) return mk("gsc_sitemaps", "Search Console sitemap submission", "needs_credentials", "Needs a working Search Console connection with a selected property.", { missing: ["Search Console connection"], action: "Connect Google and select a property." });
    const snap = await sitemapSnapshot();
    const write = hasSitemapWriteScope(meta);
    const ours = snap?.items.find((i) => i.path.replace(/\/$/, "") === `${site.url}/sitemap.xml`);
    if (!write) return mk("gsc_sitemaps", "Search Console sitemap submission", "partial", "Sitemaps can be read, not submitted: this connection has read-only access.", { missing: ["Search Console write permission"], action: "Disconnect and reconnect Google to grant permission to submit sitemaps." });
    if (!snap) return mk("gsc_sitemaps", "Search Console sitemap submission", "configured", "Permission granted; Google has not been asked for the sitemap list yet.", { action: "Open Search Console tools and click “Refresh from Google”." });
    if (!ours?.lastSubmitted) return mk("gsc_sitemaps", "Search Console sitemap submission", "partial", `Google lists ${snap.items.length} sitemap(s); ${site.url}/sitemap.xml is not among the submitted ones.`, { lastSuccess: snap.fetchedAt, action: "Submit the sitemap under Search Console tools." });
    if (ours.errors) return mk("gsc_sitemaps", "Search Console sitemap submission", "failing", `Google reports ${ours.errors} error(s) in the sitemap.`, { lastSuccess: snap.fetchedAt, lastError: `${ours.errors} sitemap error(s)`, action: "Open the sitemap in Search Console to see the errors." });
    return mk("gsc_sitemaps", "Search Console sitemap submission", "verified", "Google's own record shows the sitemap submitted, with no errors.", { lastSuccess: snap.fetchedAt });
  });

  await safe("url_inspection", "URL Inspection API", async () => {
    if (!meta.gscSite || !tokenOk) return mk("url_inspection", "URL Inspection API", "needs_credentials", "Needs a working Search Console connection with a selected property.", { missing: ["Search Console connection"], action: "Connect Google and select a property." });
    const last = await db().urlInspection.findFirst({ orderBy: { inspectedAt: "desc" } });
    return last ? mk("url_inspection", "URL Inspection API", "verified", `Google answered an inspection (${last.verdict ?? "no verdict"}).`, { lastSuccess: iso(last.inspectedAt) }) : mk("url_inspection", "URL Inspection API", "configured", "Available, but no URL has been inspected yet.", { action: "Inspect one URL under Search Console tools." });
  });

  // --- The website's own files
  const base = auditBase();
  await safe("sitemap_file", "Website sitemap.xml", async () => {
    const r = await httpCheck(`${base}/sitemap.xml`);
    if (!r.ok) return mk("sitemap_file", "Website sitemap.xml", "failing", `${base}/sitemap.xml returned HTTP ${r.status}.`, { lastError: `HTTP ${r.status}`, action: "Serve a valid XML sitemap." });
    const n = [...r.text.matchAll(/<loc>/g)].length;
    return n ? mk("sitemap_file", "Website sitemap.xml", "verified", `Fetched live: ${n} URL(s).`, { lastSuccess: now }) : mk("sitemap_file", "Website sitemap.xml", "failing", "Reachable but lists no URLs.", { action: "Make sure the sitemap lists the indexable pages." });
  });
  await safe("robots", "Website robots.txt", async () => {
    const url = process.env.AUDIT_ROBOTS_URL ?? `${site.url}/robots.txt`;
    const r = await httpCheck(url);
    if (!r.ok) return mk("robots", "Website robots.txt", "failing", `${url} returned HTTP ${r.status}.`, { lastError: `HTTP ${r.status}`, action: "Serve robots.txt at the domain root." });
    if (/^\s*disallow:\s*\/\s*$/im.test(r.text) && /user-agent:\s*\*/i.test(r.text)) return mk("robots", "Website robots.txt", "failing", "robots.txt blocks the whole site for every crawler.", { lastSuccess: now, lastError: "Disallow: /", action: "Remove the blanket Disallow." });
    return /sitemap:/i.test(r.text) ? mk("robots", "Website robots.txt", "verified", "Fetched live; references the sitemap.", { lastSuccess: now }) : mk("robots", "Website robots.txt", "partial", "Fetched live, but it does not reference the sitemap.", { lastSuccess: now, action: `Add “Sitemap: ${site.url}/sitemap.xml”.` });
  });

  // --- Tracking tags (the server cannot see inside a visitor's browser)
  const gtm = process.env.NEXT_PUBLIC_GTM_ID?.trim(), ga4id = process.env.NEXT_PUBLIC_GA4_ID?.trim(), pixel = process.env.NEXT_PUBLIC_META_PIXEL_ID?.trim();
  await safe("gtm", "Google Tag Manager", async () => gtm
    ? mk("gtm", "Google Tag Manager", "configured", `Container ${gtm} is loaded after consent. The server cannot see inside the visitor's browser.`, { action: "Verify with GTM Preview mode (tagassistant.google.com)." })
    : mk("gtm", "Google Tag Manager", "needs_credentials", "No container configured.", { missing: ["NEXT_PUBLIC_GTM_ID"], action: "Optional. Set it to use GTM; it is a build-time variable, so rebuild." }));
  await safe("ga4_tag", "GA4 tracking tag", async () => {
    if (!ga4id && !gtm) return mk("ga4_tag", "GA4 tracking tag", "needs_credentials", "No GA4 ID or GTM container configured.", { missing: ["NEXT_PUBLIC_GA4_ID or NEXT_PUBLIC_GTM_ID"], action: "Set one (build-time) and rebuild." });
    const recent = await db().ga4Daily.findFirst({ where: { date: { gte: new Date(Date.now() - 7 * 86_400_000) } }, orderBy: { date: "desc" } }).catch(() => null);
    const via = gtm ? "through the GTM container (the site does not load a second GA4 tag)" : `directly (${ga4id})`;
    return recent ? mk("ga4_tag", "GA4 tracking tag", "verified", `GA4 reports sessions in the last 7 days, tag loads ${via}.`, { lastSuccess: iso(recent.date) }) : mk("ga4_tag", "GA4 tracking tag", "configured", `Tag loads ${via}, but GA4 has reported no sessions in the last 7 days.`, { action: "Use GA4 DebugView / Realtime to confirm events arrive; accept the consent banner first." });
  });
  await safe("meta_pixel", "Meta Pixel", async () => pixel
    ? mk("meta_pixel", "Meta Pixel", "configured", `Pixel ${pixel} loads after consent. Meta offers no read API without an access token, so the server cannot verify it.`, { action: "Verify with the Meta Pixel Helper extension or Events Manager → Test events." })
    : mk("meta_pixel", "Meta Pixel", "needs_credentials", "No Pixel configured.", { missing: ["NEXT_PUBLIC_META_PIXEL_ID"], action: "Optional. Set it (build-time) and rebuild." }));
  rows.push(mk("google_ads", "Google Ads conversion tag", "not_implemented", "The website has no built-in Google Ads tag.", { action: "If you run Google Ads, add the conversion tag inside the GTM container." }));

  // --- Performance, crawler
  await safe("pagespeed", "PageSpeed Insights", async () => {
    const last = await db().pageSpeedRun.findFirst({ orderBy: { fetchedAt: "desc" } });
    if (!last) return mk("pagespeed", "PageSpeed Insights", "configured", "No measurement has run yet.", { missing: process.env.PAGESPEED_API_KEY ? [] : ["PAGESPEED_API_KEY (optional; keyless quota is small)"], action: "Measure a page under Core Web Vitals." });
    const ok = await db().pageSpeedRun.findFirst({ where: { error: null }, orderBy: { fetchedAt: "desc" } });
    return last.error ? mk("pagespeed", "PageSpeed Insights", "failing", "The latest measurement failed.", { lastSuccess: iso(ok?.fetchedAt), lastError: last.error, action: "Add PAGESPEED_API_KEY or retry later." }) : mk("pagespeed", "PageSpeed Insights", "verified", `Latest run scored ${last.score ?? "n/a"} (lab).`, { lastSuccess: iso(last.fetchedAt) });
  });
  await safe("crawler", "Technical SEO crawler", async () => {
    const last = await db().auditRun.findFirst({ where: { status: "DONE" }, orderBy: { startedAt: "desc" } });
    return last && last.pagesCrawled > 0 ? mk("crawler", "Technical SEO crawler", "verified", `Crawled ${last.pagesCrawled} page(s) of ${last.baseUrl}.`, { lastSuccess: iso(last.finishedAt) }) : mk("crawler", "Technical SEO crawler", "configured", last ? "The last crawl reached no pages." : "No crawl has run yet.", { action: "Run a crawl under Site audit." });
  });

  // --- AI and research providers (live key tests where a key exists)
  for (const p of ["groq", "gemini", "openai", "anthropic"] as const) {
    await safe(p, `AI provider: ${p}`, async () => {
      const key = await getSecret(p).catch(() => null);
      if (!key) return mk(p, `AI provider: ${p}`, "needs_credentials", "No API key.", { missing: [p === "groq" ? "GROQ_API_KEY or a key saved in Integrations" : p === "gemini" ? "GEMINI_API_KEY or a key saved in Integrations" : "API key saved in Integrations"], action: "Optional unless this is your chosen AI provider." });
      if (!isProvider(p)) return mk(p, `AI provider: ${p}`, "configured", "Key present.");
      const r = await testProvider(p, key);
      await recordTest(p, r.ok, r.ok ? undefined : r.error, r.ok ? { models: r.models } : undefined).catch(() => {});
      return r.ok ? mk(p, `AI provider: ${p}`, "verified", `Live model-list call OK (${r.models.length} models).`, { lastSuccess: now }) : mk(p, `AI provider: ${p}`, "failing", "Live call failed.", { lastError: r.error, action: "Check the key, its permissions and billing." });
    });
  }
  for (const p of ["dataforseo", "tavily"] as const) {
    await safe(p, `Research provider: ${p}`, async () => {
      const c = creds.find((x) => x.provider === p);
      if (!c?.connected) return mk(p, `Research provider: ${p}`, "needs_credentials", "No credentials.", { missing: [`${p} credentials saved in Integrations`], action: p === "dataforseo" ? "Optional. Without it, keyword volume and difficulty show as “not available” (never estimated)." : "Optional. Without it, article drafts have no web sources." });
      const r = await testProviderKey(p);
      await recordTest(p, r.ok, r.ok ? undefined : r.error).catch(() => {});
      return r.ok ? mk(p, `Research provider: ${p}`, "verified", "Live test call OK.", { lastSuccess: now }) : mk(p, `Research provider: ${p}`, "failing", "Live test call failed.", { lastError: r.error, action: "Check the credentials and account balance." });
    });
  }

  // --- Scheduler and notifications
  await safe("scheduler", "Automation scheduler", async () => {
    const secret = process.env.CRON_SECRET ?? "";
    if (secret.length < 16) return mk("scheduler", "Automation scheduler", "needs_credentials", "The cron endpoint is disabled.", { missing: ["CRON_SECRET (16+ characters)"], action: "Set it and have your host call /api/cron/tick with `Authorization: Bearer <secret>` every few minutes." });
    const cfg = automationConfig();
    if (!cfg.enabled) return mk("scheduler", "Automation scheduler", "partial", "Paused by SEO_AUTOMATION_ENABLED=false.", { action: "Set it to true to resume scheduled automations." });
    const [ok, dead, enabled] = await Promise.all([
      db().job.findFirst({ where: { status: "SUCCEEDED", automation: { not: null } }, orderBy: { finishedAt: "desc" } }),
      db().job.count({ where: { status: "DEAD", finishedAt: { gte: new Date(Date.now() - 86_400_000) } } }),
      db().automation.count({ where: { enabled: true } }),
    ]);
    if (dead) return mk("scheduler", "Automation scheduler", "failing", `${dead} job(s) failed after all retries in the last 24 hours.`, { lastSuccess: iso(ok?.finishedAt), lastError: `${dead} dead job(s)`, action: "Open Automation → Job history, read the log and retry." });
    if (!enabled) return mk("scheduler", "Automation scheduler", "configured", "Endpoint is protected and ready; no automation is enabled.", { action: "Enable the workflows you want under Automation." });
    return ok?.finishedAt && Date.now() - ok.finishedAt.getTime() < 2 * 86_400_000 ? mk("scheduler", "Automation scheduler", "verified", `${enabled} automation(s) enabled; a scheduled job succeeded recently.`, { lastSuccess: iso(ok.finishedAt) }) : mk("scheduler", "Automation scheduler", "configured", `${enabled} automation(s) enabled, but no scheduled job has succeeded in the last 2 days.`, { lastSuccess: iso(ok?.finishedAt), action: "Confirm your host's cron is calling /api/cron/tick." });
  });
  await safe("notifications", "Failure notifications", async () => {
    const email = process.env.NOTIFY_EMAIL_TO && process.env.RESEND_API_KEY, hook = process.env.NOTIFY_WEBHOOK_URL;
    return email || hook ? mk("notifications", "Failure notifications", "configured", `${[email ? "e-mail" : "", hook ? "webhook" : ""].filter(Boolean).join(" and ")} configured. A test message is not sent automatically, so delivery is unproven.`, { action: "Force a job failure once and confirm the alert arrives." }) : mk("notifications", "Failure notifications", "needs_credentials", "No notification channel.", { missing: ["NOTIFY_EMAIL_TO + RESEND_API_KEY, or NOTIFY_WEBHOOK_URL"], action: "Set one so failed automations alert someone." });
  });

  const report: AuditReport = { at: now, rows };
  await db().setting.upsert({ where: { key: KEY }, create: { key: KEY, value: report as never }, update: { value: report as never } });
  return report;
}
