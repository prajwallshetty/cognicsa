import "server-only";
import { db } from "@/lib/db";
import { getSecret, recordTest, setSecret } from "@/lib/credentials";
import { absoluteUrl, basePath, site } from "@/lib/site";

/**
 * Google integration: OAuth 2.0 (offline access), Search Console and GA4.
 * Requires GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET (a Google Cloud OAuth "Web application" client).
 * GOOGLE_API_BASE_URL redirects all Google hosts to one origin (used by automated tests only).
 */
const TEST_BASE = process.env.GOOGLE_API_BASE_URL?.replace(/\/$/, "");
const host = (h: string, path: string) => (TEST_BASE ? `${TEST_BASE}/${h}${path}` : `https://${h}${path}`);

export const googleConfigured = () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
export const redirectUri = () => process.env.GOOGLE_REDIRECT_URI ?? absoluteUrl("/api/google/callback");

export const SCOPES = [
  "openid",
  "email",
  "https://www.googleapis.com/auth/webmasters.readonly",
  "https://www.googleapis.com/auth/analytics.readonly",
];

export function authUrl(state: string) {
  const p = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID ?? "",
    redirect_uri: redirectUri(),
    response_type: "code",
    scope: SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent",
    state,
  });
  return `${TEST_BASE ? `${TEST_BASE}/accounts.google.com/o/oauth2/v2/auth` : "https://accounts.google.com/o/oauth2/v2/auth"}?${p}`;
}

async function tokenRequest(body: Record<string, string>) {
  const res = await fetch(host("oauth2.googleapis.com", "/token"), {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID ?? "", client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "", ...body }),
    signal: AbortSignal.timeout(20_000),
  });
  const j = await res.json();
  if (!res.ok) throw new Error(j.error_description ?? j.error ?? `HTTP ${res.status}`);
  return j as { access_token: string; refresh_token?: string; scope?: string; id_token?: string };
}

/** Completes the OAuth flow and stores the refresh token encrypted. */
export async function connectWithCode(code: string) {
  const t = await tokenRequest({ code, grant_type: "authorization_code", redirect_uri: redirectUri() });
  if (!t.refresh_token) throw new Error("Google did not return a refresh token. Remove the app's access in your Google account and connect again.");
  let email: string | undefined;
  try {
    email = JSON.parse(Buffer.from(t.id_token!.split(".")[1], "base64url").toString()).email;
  } catch {}
  await setSecret("google", t.refresh_token, { email, scopes: t.scope });
  await recordTest("google", true);
}

async function accessToken() {
  const refresh = await getSecret("google");
  if (!refresh) throw new Error("Google is not connected.");
  return (await tokenRequest({ grant_type: "refresh_token", refresh_token: refresh })).access_token;
}

async function gget(h: string, path: string, token: string, init?: RequestInit) {
  const res = await fetch(host(h, path), { ...init, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(init?.headers ?? {}) }, signal: AbortSignal.timeout(60_000) });
  const j = await res.json();
  if (!res.ok) throw new Error(j.error?.message ?? `HTTP ${res.status}`);
  return j;
}

/** Lists Search Console properties and GA4 properties the connected account can access. */
export async function listProperties() {
  const token = await accessToken();
  const [sites, summaries] = await Promise.allSettled([
    gget("www.googleapis.com", "/webmasters/v3/sites", token),
    gget("analyticsadmin.googleapis.com", "/v1beta/accountSummaries?pageSize=200", token),
  ]);
  return {
    sites: sites.status === "fulfilled" ? ((sites.value.siteEntry ?? []) as { siteUrl: string; permissionLevel: string }[]) : [],
    sitesError: sites.status === "rejected" ? String(sites.reason?.message ?? sites.reason) : null,
    properties:
      summaries.status === "fulfilled"
        ? ((summaries.value.accountSummaries ?? []) as { propertySummaries?: { property: string; displayName: string }[] }[]).flatMap((a) => a.propertySummaries ?? [])
        : [],
    propertiesError: summaries.status === "rejected" ? String(summaries.reason?.message ?? summaries.reason) : null,
  };
}

export async function saveSelection(gscSite: string | null, ga4Property: string | null) {
  const row = await db().credential.findUnique({ where: { provider: "google" } });
  if (!row) throw new Error("Google is not connected.");
  await db().credential.update({ where: { provider: "google" }, data: { meta: { ...((row.meta as object) ?? {}), gscSite, ga4Property } } });
}

export async function googleMeta() {
  const row = await db().credential.findUnique({ where: { provider: "google" } });
  return (row?.meta ?? {}) as { email?: string; scopes?: string; gscSite?: string | null; ga4Property?: string | null };
}

const iso = (d: Date) => d.toISOString().slice(0, 10);
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000);

/** Pulls the last `days` of Search Console data for Academy pages only. */
export async function syncSearchConsole(days = 28) {
  const meta = await googleMeta();
  if (!meta.gscSite) throw new Error("No Search Console property selected.");
  const token = await accessToken();
  const prefix = `${site.url}${basePath}/`;
  const path = `/webmasters/v3/sites/${encodeURIComponent(meta.gscSite)}/searchAnalytics/query`;
  const filter = [{ filters: [{ dimension: "page", operator: "contains", expression: prefix }] }];
  const range = { startDate: iso(daysAgo(days + 3)), endDate: iso(daysAgo(3)) }; // Search Console data lags ~2–3 days

  const daily = await gget("www.googleapis.com", path, token, { method: "POST", body: JSON.stringify({ ...range, dimensions: ["date"], dimensionFilterGroups: filter, rowLimit: 1000 }) });
  for (const r of (daily.rows ?? []) as { keys: string[]; clicks: number; impressions: number; ctr: number; position: number }[]) {
    const date = new Date(r.keys[0]);
    await db().gscDaily.upsert({ where: { date }, create: { date, clicks: r.clicks, impressions: r.impressions, ctr: r.ctr, position: r.position }, update: { clicks: r.clicks, impressions: r.impressions, ctr: r.ctr, position: r.position } });
  }

  let rows = 0;
  for (let start = 0; start < 50_000; start += 25_000) {
    const j = await gget("www.googleapis.com", path, token, { method: "POST", body: JSON.stringify({ ...range, dimensions: ["date", "query", "page"], dimensionFilterGroups: filter, rowLimit: 25_000, startRow: start }) });
    const batch = (j.rows ?? []) as { keys: string[]; clicks: number; impressions: number; position: number }[];
    for (const r of batch) {
      const date = new Date(r.keys[0]);
      const data = { clicks: r.clicks, impressions: r.impressions, position: r.position };
      await db().gscRow.upsert({ where: { date_query_page: { date, query: r.keys[1].slice(0, 300), page: r.keys[2].slice(0, 500) } }, create: { date, query: r.keys[1].slice(0, 300), page: r.keys[2].slice(0, 500), ...data }, update: data });
    }
    rows += batch.length;
    if (batch.length < 25_000) break;
  }
  await db().integration.upsert({ where: { key: "gsc" }, create: { key: "gsc", lastSyncAt: new Date(), meta: { rows } }, update: { lastSyncAt: new Date(), lastError: null, meta: { rows } } });
  return { days: (daily.rows ?? []).length, rows };
}

/** Pulls GA4 sessions, users, organic sessions and key events for the last `days`. */
export async function syncGa4(days = 28) {
  const meta = await googleMeta();
  if (!meta.ga4Property) throw new Error("No GA4 property selected.");
  const token = await accessToken();
  const property = meta.ga4Property.replace(/^properties\//, "");
  const path = `/v1beta/properties/${property}:runReport`;
  const dateRanges = [{ startDate: `${days}daysAgo`, endDate: "today" }];
  const pageFilter = { filter: { fieldName: "pagePath", stringFilter: { matchType: "BEGINS_WITH", value: `${basePath}/` || "/" } } };

  const all = await gget("analyticsdata.googleapis.com", path, token, { method: "POST", body: JSON.stringify({ dateRanges, dimensions: [{ name: "date" }], metrics: [{ name: "sessions" }, { name: "totalUsers" }, { name: "keyEvents" }], dimensionFilter: pageFilter, limit: 1000 }) });
  const organic = await gget("analyticsdata.googleapis.com", path, token, {
    method: "POST",
    body: JSON.stringify({
      dateRanges,
      dimensions: [{ name: "date" }],
      metrics: [{ name: "sessions" }],
      dimensionFilter: { andGroup: { expressions: [pageFilter, { filter: { fieldName: "sessionDefaultChannelGroup", stringFilter: { matchType: "EXACT", value: "Organic Search" } } }] } },
      limit: 1000,
    }),
  });
  const org = new Map<string, number>(((organic.rows ?? []) as { dimensionValues: { value: string }[]; metricValues: { value: string }[] }[]).map((r) => [r.dimensionValues[0].value, Number(r.metricValues[0].value)]));
  let n = 0;
  for (const r of (all.rows ?? []) as { dimensionValues: { value: string }[]; metricValues: { value: string }[] }[]) {
    const d = r.dimensionValues[0].value; // YYYYMMDD
    const date = new Date(`${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`);
    const data = { sessions: Number(r.metricValues[0].value), users: Number(r.metricValues[1].value), keyEvents: Number(r.metricValues[2].value), organicSessions: org.get(d) ?? 0 };
    await db().ga4Daily.upsert({ where: { date }, create: { date, ...data }, update: data });
    n++;
  }
  await db().integration.upsert({ where: { key: "ga4" }, create: { key: "ga4", lastSyncAt: new Date(), meta: { days: n } }, update: { lastSyncAt: new Date(), lastError: null, meta: { days: n } } });
  return { days: n };
}

/** Per-page GA4 metrics (sessions, organic sessions, key events) so enquiries can be tied to landing pages. */
export async function syncGa4Pages(days = 28) {
  const meta = await googleMeta();
  if (!meta.ga4Property) throw new Error("No GA4 property selected.");
  const token = await accessToken();
  const property = meta.ga4Property.replace(/^properties\//, "");
  const path = `/v1beta/properties/${property}:runReport`;
  const dateRanges = [{ startDate: `${days}daysAgo`, endDate: "today" }];
  const pageFilter = { filter: { fieldName: "pagePath", stringFilter: { matchType: "BEGINS_WITH", value: `${basePath}/` || "/" } } };
  type R = { dimensionValues: { value: string }[]; metricValues: { value: string }[] }[];
  const all = (await gget("analyticsdata.googleapis.com", path, token, { method: "POST", body: JSON.stringify({ dateRanges, dimensions: [{ name: "date" }, { name: "pagePath" }], metrics: [{ name: "sessions" }, { name: "keyEvents" }], dimensionFilter: pageFilter, limit: 10000 }) })).rows as R | undefined;
  const organic = (await gget("analyticsdata.googleapis.com", path, token, {
    method: "POST",
    body: JSON.stringify({ dateRanges, dimensions: [{ name: "date" }, { name: "pagePath" }], metrics: [{ name: "sessions" }], dimensionFilter: { andGroup: { expressions: [pageFilter, { filter: { fieldName: "sessionDefaultChannelGroup", stringFilter: { matchType: "EXACT", value: "Organic Search" } } }] } }, limit: 10000 }),
  })).rows as R | undefined;
  const org = new Map((organic ?? []).map((r) => [`${r.dimensionValues[0].value}|${r.dimensionValues[1].value}`, Number(r.metricValues[0].value)]));
  let n = 0;
  for (const r of all ?? []) {
    const d = r.dimensionValues[0].value, page = r.dimensionValues[1].value.slice(0, 500);
    const date = new Date(`${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`);
    const data = { sessions: Number(r.metricValues[0].value), keyEvents: Number(r.metricValues[1].value), organicSessions: org.get(`${d}|${r.dimensionValues[1].value}`) ?? 0 };
    await db().ga4Page.upsert({ where: { date_page: { date, page } }, create: { date, page, ...data }, update: data });
    n++;
  }
  return { rows: n };
}

export async function recordIntegrationError(key: string, error: string) {
  await db().integration.upsert({ where: { key }, create: { key, lastError: error.slice(0, 500) }, update: { lastError: error.slice(0, 500) } });
}

export { site };
