import "server-only";
import { db } from "@/lib/prisma";
import { getSecret, recordTest, setSecret } from "@/lib/credentials";
import { site } from "@/lib/site";
import { absoluteUrl } from "@/lib/seo";
import { urlInProperty } from "@/lib/seo/property";

/**
 * Google integration: OAuth 2.0 (offline access), Search Console and GA4.
 * Requires GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET (a Google Cloud OAuth "Web application" client).
 * GOOGLE_API_BASE_URL redirects all Google hosts to one origin (used by automated tests only).
 */
const TEST_BASE = process.env.GOOGLE_API_BASE_URL?.replace(/\/$/, "");
const host = (h: string, path: string) => (TEST_BASE ? `${TEST_BASE}/${h}${path}` : `https://${h}${path}`);

/** OAuth client: environment variables win; otherwise the client saved (encrypted) in Settings → Integrations. */
export async function googleClient(): Promise<{ id: string; secret: string; source: "environment" | "settings" } | null> {
  if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) return { id: process.env.GOOGLE_CLIENT_ID, secret: process.env.GOOGLE_CLIENT_SECRET, source: "environment" };
  const raw = await getSecret("google_client");
  if (!raw) return null;
  try { const j = JSON.parse(raw) as { id?: string; secret?: string }; return j.id && j.secret ? { id: j.id, secret: j.secret, source: "settings" } : null; } catch { return null; }
}
export const googleConfigured = async () => Boolean(await googleClient());
export const redirectUri = () => process.env.GOOGLE_REDIRECT_URI ?? absoluteUrl("/api/google/callback");

export const SCOPES = [
  "openid",
  "email",
  // Read/write: reading data and URL Inspection need only read access, but submitting sitemaps needs write access.
  "https://www.googleapis.com/auth/webmasters",
  "https://www.googleapis.com/auth/analytics.readonly",
];

export async function authUrl(state: string) {
  const p = new URLSearchParams({
    client_id: (await googleClient())?.id ?? "",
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
  const client = await googleClient();
  if (!client) throw new Error("Google OAuth client is not configured.");
  const res = await fetch(host("oauth2.googleapis.com", "/token"), {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: client.id, client_secret: client.secret, ...body }),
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

/** Exchanges the stored refresh token for an access token: proof the connection still works. Throws with Google's reason otherwise. */
export async function googleAccessCheck() { await accessToken(); }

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

/** Pulls the last `days` of Search Console data for the whole site . */
export async function syncSearchConsole(days = 28) {
  const meta = await googleMeta();
  if (!meta.gscSite) throw new Error("No Search Console property selected.");
  const token = await accessToken();
  const prefix = `${site.url}/`;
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
  const pageFilter = { filter: { fieldName: "pagePath", stringFilter: { matchType: "BEGINS_WITH", value: "/" } } };

  const all = await gget("analyticsdata.googleapis.com", path, token, { method: "POST", body: JSON.stringify({ dateRanges, dimensions: [{ name: "date" }], metrics: [{ name: "sessions" }, { name: "totalUsers" }, { name: "keyEvents" }, { name: "screenPageViews" }, { name: "newUsers" }, { name: "engagedSessions" }], dimensionFilter: pageFilter, limit: 1000 }) });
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
    const m = (i: number) => Number(r.metricValues[i]?.value ?? 0) || 0;
    const data = { sessions: m(0), users: m(1), keyEvents: m(2), views: m(3), newUsers: m(4), engagedSessions: m(5), organicSessions: org.get(d) ?? 0 };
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
  const pageFilter = { filter: { fieldName: "pagePath", stringFilter: { matchType: "BEGINS_WITH", value: "/" } } };
  type R = { dimensionValues: { value: string }[]; metricValues: { value: string }[] }[];
  const all = (await gget("analyticsdata.googleapis.com", path, token, { method: "POST", body: JSON.stringify({ dateRanges, dimensions: [{ name: "date" }, { name: "pagePath" }], metrics: [{ name: "sessions" }, { name: "keyEvents" }, { name: "screenPageViews" }, { name: "totalUsers" }, { name: "engagedSessions" }, { name: "userEngagementDuration" }], dimensionFilter: pageFilter, limit: 10000 }) })).rows as R | undefined;
  const organic = (await gget("analyticsdata.googleapis.com", path, token, {
    method: "POST",
    body: JSON.stringify({ dateRanges, dimensions: [{ name: "date" }, { name: "pagePath" }], metrics: [{ name: "sessions" }], dimensionFilter: { andGroup: { expressions: [pageFilter, { filter: { fieldName: "sessionDefaultChannelGroup", stringFilter: { matchType: "EXACT", value: "Organic Search" } } }] } }, limit: 10000 }),
  })).rows as R | undefined;
  const org = new Map((organic ?? []).map((r) => [`${r.dimensionValues[0].value}|${r.dimensionValues[1].value}`, Number(r.metricValues[0].value)]));
  let n = 0;
  for (const r of all ?? []) {
    const d = r.dimensionValues[0].value, page = r.dimensionValues[1].value.slice(0, 500);
    const date = new Date(`${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`);
    const m = (i: number) => Number(r.metricValues[i]?.value ?? 0) || 0;
    const data = { sessions: m(0), keyEvents: m(1), views: m(2), users: m(3), engagedSessions: m(4), engagementSec: m(5), organicSessions: org.get(`${d}|${r.dimensionValues[1].value}`) ?? 0 };
    await db().ga4Page.upsert({ where: { date_page: { date, page } }, create: { date, page, ...data }, update: data });
    n++;
  }
  return { rows: n };
}

const gaDate = (d: string) => new Date(`${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`);
type GaRow = { dimensionValues: { value: string }[]; metricValues: { value: string }[] };
const TRACKED_EVENTS = ["page_view", "whatsapp_click", "generate_lead", "counselling_request", "workshop_enquiry", "phone_click", "email_click"];

/**
 * GA4 breakdowns by day (channel, device, country, city, new vs returning, campaign, LinkedIn/Instagram visits, tracked events).
 * Only aggregate counts are stored. Each kind is replaced for the synced window, so reruns are idempotent.
 */
export async function syncGa4Breakdowns(days = 28) {
  const meta = await googleMeta();
  if (!meta.ga4Property) throw new Error("No GA4 property selected.");
  const token = await accessToken();
  const path = `/v1beta/properties/${meta.ga4Property.replace(/^properties\//, "")}:runReport`;
  const dateRanges = [{ startDate: `${days}daysAgo`, endDate: "today" }];
  const pageFilter = { filter: { fieldName: "pagePath", stringFilter: { matchType: "BEGINS_WITH", value: "/" } } };
  const from = gaDate(new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10).replace(/-/g, ""));
  const run = async (dims: string[], metrics: string[], filter: object = pageFilter, limit = 10000) =>
    ((await gget("analyticsdata.googleapis.com", path, token, { method: "POST", body: JSON.stringify({ dateRanges, dimensions: [{ name: "date" }, ...dims.map((name) => ({ name }))], metrics: metrics.map((name) => ({ name })), dimensionFilter: filter, limit }) })).rows ?? []) as GaRow[];
  const store = async (kind: string, rows: { date: Date; key: string; v: Partial<Record<"sessions" | "users" | "views" | "engagedSessions" | "keyEvents" | "events", number>> }[]) => {
    const merged = new Map<string, (typeof rows)[number]>();
    for (const r of rows) { const k = `${+r.date}|${r.key}`; const m = merged.get(k); if (m) for (const f of Object.keys(r.v) as (keyof typeof r.v)[]) m.v[f] = (m.v[f] ?? 0) + (r.v[f] ?? 0); else merged.set(k, { ...r, v: { ...r.v } }); }
    await db().$transaction([
      db().ga4Dim.deleteMany({ where: { kind, date: { gte: from } } }),
      db().ga4Dim.createMany({ data: [...merged.values()].map((r) => ({ date: r.date, kind, key: r.key.slice(0, 200), ...r.v })), skipDuplicates: true }),
    ]);
    return merged.size;
  };
  const n = (r: GaRow, i: number) => Number(r.metricValues[i]?.value ?? 0) || 0;
  const std = ["sessions", "totalUsers", "screenPageViews", "engagedSessions", "keyEvents"];
  const stdV = (r: GaRow) => ({ sessions: n(r, 0), users: n(r, 1), views: n(r, 2), engagedSessions: n(r, 3), keyEvents: n(r, 4) });
  const out: Record<string, number> = {};
  const errors: string[] = [];
  const jobs: [string, string[], () => Promise<number>][] = [
    ["channel", ["sessionDefaultChannelGroup"], async () => store("channel", (await run(["sessionDefaultChannelGroup"], std)).map((r) => ({ date: gaDate(r.dimensionValues[0].value), key: r.dimensionValues[1].value || "(not set)", v: stdV(r) })))],
    ["device", ["deviceCategory"], async () => store("device", (await run(["deviceCategory"], std)).map((r) => ({ date: gaDate(r.dimensionValues[0].value), key: r.dimensionValues[1].value || "(not set)", v: stdV(r) })))],
    ["country", ["country"], async () => store("country", (await run(["country"], std)).map((r) => ({ date: gaDate(r.dimensionValues[0].value), key: r.dimensionValues[1].value || "(not set)", v: stdV(r) })))],
    ["city", ["city"], async () => store("city", (await run(["city"], std)).map((r) => ({ date: gaDate(r.dimensionValues[0].value), key: r.dimensionValues[1].value || "(not set)", v: stdV(r) })))],
    ["visitor", ["newVsReturning"], async () => store("visitor", (await run(["newVsReturning"], std)).map((r) => ({ date: gaDate(r.dimensionValues[0].value), key: r.dimensionValues[1].value || "(not set)", v: stdV(r) })))],
    ["campaign", ["sessionCampaignName", "sessionSource", "sessionMedium"], async () => store("campaign", (await run(["sessionCampaignName", "sessionSource", "sessionMedium"], std)).map((r) => ({ date: gaDate(r.dimensionValues[0].value), key: `${r.dimensionValues[1].value}|${r.dimensionValues[2].value}|${r.dimensionValues[3].value}`, v: stdV(r) })))],
    // LinkedIn / Instagram visits by landing page. Only aggregate counts; no user-level data is requested.
    ["social", ["sessionSource", "landingPage"], async () => store("social", (await run(["sessionSource", "landingPage"], std, { orGroup: { expressions: ["linkedin", "lnkd.in", "instagram"].map((value) => ({ filter: { fieldName: "sessionSource", stringFilter: { matchType: "CONTAINS", value, caseSensitive: false } } })) } })).map((r) => ({ date: gaDate(r.dimensionValues[0].value), key: `${r.dimensionValues[1].value}|${(r.dimensionValues[2].value || "/").replace(/[?#].*$/, "")}`, v: stdV(r) })))],
    ["event", ["eventName"], async () => store("event", (await run(["eventName"], ["eventCount"], { andGroup: { expressions: [pageFilter, { filter: { fieldName: "eventName", inListFilter: { values: TRACKED_EVENTS } } }] } })).map((r) => ({ date: gaDate(r.dimensionValues[0].value), key: r.dimensionValues[1].value, v: { events: n(r, 0) } })))],
  ];
  for (const [kind, , fn] of jobs) { try { out[kind] = await fn(); } catch (e) { errors.push(`${kind}: ${e instanceof Error ? e.message : e}`); } }
  await db().integration.upsert({ where: { key: "ga4" }, create: { key: "ga4", lastSyncAt: new Date(), meta: { breakdowns: out } }, update: { lastSyncAt: new Date(), ...(errors.length ? { lastError: errors.join(" · ").slice(0, 500) } : {}) } });
  if (errors.length === jobs.length) throw new Error(errors[0]);
  return { rows: out, errors };
}

/** Unique users over an arbitrary range cannot be summed from daily rows, so this asks GA4 directly (cached by the caller). */
export async function ga4RangeTotals(from: string, to: string) {
  const meta = await googleMeta();
  if (!meta.ga4Property) throw new Error("GA4 is not connected.");
  const token = await accessToken();
  const j = await gget("analyticsdata.googleapis.com", `/v1beta/properties/${meta.ga4Property.replace(/^properties\//, "")}:runReport`, token, {
    method: "POST",
    body: JSON.stringify({ dateRanges: [{ startDate: from, endDate: to }], metrics: ["totalUsers", "newUsers", "sessions", "screenPageViews"].map((name) => ({ name })), dimensionFilter: { filter: { fieldName: "pagePath", stringFilter: { matchType: "BEGINS_WITH", value: "/" } } } }),
  });
  const v = ((j.rows?.[0]?.metricValues ?? []) as { value: string }[]).map((m) => Number(m.value) || 0);
  return { users: v[0] ?? 0, newUsers: v[1] ?? 0, sessions: v[2] ?? 0, views: v[3] ?? 0 };
}

/** Search Console performance split by country and device (per day). */
export async function syncGscBreakdowns(days = 28) {
  const meta = await googleMeta();
  if (!meta.gscSite) throw new Error("No Search Console property selected.");
  const token = await accessToken();
  const prefix = `${site.url}/`;
  const path = `/webmasters/v3/sites/${encodeURIComponent(meta.gscSite)}/searchAnalytics/query`;
  const filter = [{ filters: [{ dimension: "page", operator: "contains", expression: prefix }] }];
  const range = { startDate: iso(daysAgo(days + 3)), endDate: iso(daysAgo(3)) };
  const out: Record<string, number> = {};
  for (const kind of ["country", "device"] as const) {
    const j = await gget("www.googleapis.com", path, token, { method: "POST", body: JSON.stringify({ ...range, dimensions: ["date", kind], dimensionFilterGroups: filter, rowLimit: 25_000 }) });
    const rows = ((j.rows ?? []) as { keys: string[]; clicks: number; impressions: number; position: number }[]).map((r) => ({ date: new Date(r.keys[0]), kind, key: r.keys[1].slice(0, 100), clicks: r.clicks, impressions: r.impressions, position: r.position }));
    await db().$transaction([db().gscDim.deleteMany({ where: { kind, date: { gte: new Date(range.startDate) } } }), db().gscDim.createMany({ data: rows, skipDuplicates: true })]);
    out[kind] = rows.length;
  }
  return out;
}

/** GA4 Realtime API (last 30 minutes). This is live data; everything else on the analytics page is a periodically synced report. */
export async function ga4Realtime() {
  const meta = await googleMeta();
  if (!meta.ga4Property) throw new Error("GA4 is not connected.");
  const token = await accessToken();
  const path = `/v1beta/properties/${meta.ga4Property.replace(/^properties\//, "")}:runRealtimeReport`;
  const rt = async (dims: string[], metrics: string[], limit = 10, extra: object = {}) =>
    ((await gget("analyticsdata.googleapis.com", path, token, { method: "POST", body: JSON.stringify({ dimensions: dims.map((name) => ({ name })), metrics: metrics.map((name) => ({ name })), limit, ...extra }) })).rows ?? []) as GaRow[];
  const num = (r: GaRow, i: number) => Number(r.metricValues[i]?.value ?? 0) || 0;
  const [total, pages, devices, countries, events] = await Promise.all([
    rt([], ["activeUsers"], 1), rt(["unifiedScreenName"], ["activeUsers", "screenPageViews"], 10), rt(["deviceCategory"], ["activeUsers"], 5), rt(["country"], ["activeUsers"], 8),
    rt(["eventName", "minutesAgo"], ["eventCount"], 15, { orderBys: [{ dimension: { dimensionName: "minutesAgo" } }] }),
  ]);
  let sources: { name: string; users: number }[] | null = null, sourcesError: string | null = null;
  try { sources = (await rt(["firstUserSource"], ["activeUsers"], 8)).map((r) => ({ name: r.dimensionValues[0].value || "(not set)", users: num(r, 0) })); } catch (e) { sourcesError = e instanceof Error ? e.message : String(e); }
  return {
    fetchedAt: new Date().toISOString(),
    activeUsers: total.length ? num(total[0], 0) : 0,
    pages: pages.map((r) => ({ name: r.dimensionValues[0].value || "(not set)", users: num(r, 0), views: num(r, 1) })),
    devices: devices.map((r) => ({ name: r.dimensionValues[0].value, users: num(r, 0) })),
    countries: countries.map((r) => ({ name: r.dimensionValues[0].value, users: num(r, 0) })),
    events: events.map((r) => ({ name: r.dimensionValues[0].value, minutesAgo: Number(r.dimensionValues[1].value), count: num(r, 0) })),
    sources, sourcesError,
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// Search Console: URL Inspection and sitemaps
// ---------------------------------------------------------------------------------------------------------------------

const WRITE_SCOPE = "https://www.googleapis.com/auth/webmasters";
/** True when the stored consent includes the read/write Search Console scope (needed only to submit sitemaps). */
export const hasSitemapWriteScope = (m: { scopes?: string }) => (m.scopes ?? "").split(/\s+/).includes(WRITE_SCOPE);

/** Like `gget`, but also accepts empty responses (a sitemap PUT answers 204) and turns scope errors into advice. */
async function gsend(h: string, path: string, token: string, init?: RequestInit) {
  const res = await fetch(host(h, path), { ...init, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(init?.headers ?? {}) }, signal: AbortSignal.timeout(60_000) });
  const text = await res.text();
  let j: { error?: { message?: string; status?: string } } | null = null;
  try { j = text ? JSON.parse(text) : null; } catch { /* non-JSON error page */ }
  if (!res.ok) {
    const msg = j?.error?.message ?? `HTTP ${res.status}`;
    if (res.status === 403 && /scope/i.test(msg)) throw new Error("Google refused: the connected account has not granted this permission. Disconnect and reconnect Google to grant it.");
    if (res.status === 429) throw new Error("Google's quota for this request was reached. Try again later.");
    throw new Error(msg);
  }
  return j as Record<string, unknown> | null;
}

export type InspectionRecord = {
  id: string; url: string; verdict: string | null; coverageState: string | null; indexingState: string | null; robotsTxtState: string | null; pageFetchState: string | null;
  googleCanonical: string | null; userCanonical: string | null; lastCrawlTime: Date | null; crawledAs: string | null; mobileVerdict: string | null; inspectedAt: Date;
};

/**
 * Asks Google what it knows about one URL (URL Inspection API). This is a READ: it never asks Google to crawl or index anything,
 * and the API has no "request indexing" method. The result is stored as history.
 */
export async function inspectUrl(rawUrl: string, by?: string) {
  const meta = await googleMeta();
  if (!meta.gscSite) throw new Error("No Search Console property is selected. Choose one under Settings → Integrations.");
  const url = rawUrl.trim();
  if (!urlInProperty(url, meta.gscSite)) throw new Error(`That URL is not inside the selected Search Console property (${meta.gscSite}). Google only inspects URLs of the property.`);
  const token = await accessToken();
  const j = await gsend("searchconsole.googleapis.com", "/v1/urlInspection/index:inspect", token, { method: "POST", body: JSON.stringify({ inspectionUrl: url, siteUrl: meta.gscSite, languageCode: "en-US" }) });
  const r = ((j?.inspectionResult ?? {}) as Record<string, Record<string, unknown> | undefined>);
  const ix = (r.indexStatusResult ?? {}) as Record<string, unknown>;
  const s = (v: unknown) => (typeof v === "string" && v ? v : null);
  const last = s(ix.lastCrawlTime);
  const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, 20) : []);
  return db().urlInspection.create({
    data: {
      url, siteUrl: meta.gscSite, verdict: s(ix.verdict), coverageState: s(ix.coverageState), indexingState: s(ix.indexingState), robotsTxtState: s(ix.robotsTxtState),
      pageFetchState: s(ix.pageFetchState), googleCanonical: s(ix.googleCanonical), userCanonical: s(ix.userCanonical), lastCrawlTime: last ? new Date(last) : null,
      crawledAs: s(ix.crawledAs), mobileVerdict: s(r.mobileUsabilityResult?.verdict), richResults: (r.richResultsResult ?? undefined) as never, sitemaps: list(ix.sitemap), referringUrls: list(ix.referringUrls), inspectedBy: by ?? null,
    },
  });
}

export type SitemapItem = {
  path: string; lastSubmitted: string | null; lastDownloaded: string | null; isPending: boolean; isSitemapsIndex: boolean; type: string | null;
  warnings: number; errors: number; contents: { type: string; submitted: number | null; indexed: number | null }[];
};
export type SitemapSnapshot = { fetchedAt: string; site: string; items: SitemapItem[] };

const num0 = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const numOrNull = (v: unknown) => { const n = Number(v); return v === undefined || v === null || !Number.isFinite(n) ? null : n; };
function toItem(x: Record<string, unknown>): SitemapItem {
  return {
    path: String(x.path ?? ""), lastSubmitted: (x.lastSubmitted as string) ?? null, lastDownloaded: (x.lastDownloaded as string) ?? null, isPending: Boolean(x.isPending), isSitemapsIndex: Boolean(x.isSitemapsIndex),
    type: (x.type as string) ?? null, warnings: num0(x.warnings), errors: num0(x.errors),
    contents: ((x.contents as Record<string, unknown>[]) ?? []).map((c) => ({ type: String(c.type ?? ""), submitted: numOrNull(c.submitted), indexed: numOrNull(c.indexed) })),
  };
}

export async function sitemapSnapshot(): Promise<SitemapSnapshot | null> {
  const row = await db().setting.findUnique({ where: { key: "gsc_sitemaps" } });
  return (row?.value as SitemapSnapshot | undefined) ?? null;
}

/** Reads the sitemaps Google has for the selected property, and keeps the answer (with its time) for display. */
export async function refreshSitemaps(): Promise<SitemapSnapshot> {
  const meta = await googleMeta();
  if (!meta.gscSite) throw new Error("No Search Console property is selected. Choose one under Settings → Integrations.");
  const token = await accessToken();
  const j = await gsend("www.googleapis.com", `/webmasters/v3/sites/${encodeURIComponent(meta.gscSite)}/sitemaps`, token);
  const snap: SitemapSnapshot = { fetchedAt: new Date().toISOString(), site: meta.gscSite, items: ((j?.sitemap as Record<string, unknown>[]) ?? []).map(toItem) };
  await db().setting.upsert({ where: { key: "gsc_sitemaps" }, create: { key: "gsc_sitemaps", value: snap as never }, update: { value: snap as never } });
  return snap;
}

/**
 * Submits a sitemap to Search Console, then reads it back. Success is reported only when Google's own record shows a
 * submission time afterwards; otherwise the caller is told the request was accepted but is not yet confirmed.
 */
export async function submitSitemap(feedpath: string) {
  const meta = await googleMeta();
  if (!meta.gscSite) throw new Error("No Search Console property is selected. Choose one under Settings → Integrations.");
  if (!hasSitemapWriteScope(meta)) throw new Error("This Google connection can only read Search Console. Disconnect and reconnect Google (it will ask for permission to submit sitemaps).");
  if (!urlInProperty(feedpath, meta.gscSite)) throw new Error(`The sitemap URL must be inside the selected property (${meta.gscSite}).`);
  const token = await accessToken();
  const before = Date.now();
  const path = `/webmasters/v3/sites/${encodeURIComponent(meta.gscSite)}/sitemaps/${encodeURIComponent(feedpath)}`;
  await gsend("www.googleapis.com", path, token, { method: "PUT" });
  const back = await gsend("www.googleapis.com", path, token);
  const item = back ? toItem(back) : null;
  const confirmed = Boolean(item?.lastSubmitted && new Date(item.lastSubmitted).getTime() >= before - 120_000);
  await refreshSitemaps().catch(() => {});
  return { confirmed, item };
}

export async function recordIntegrationError(key: string, error: string) {
  await db().integration.upsert({ where: { key }, create: { key, lastError: error.slice(0, 500) }, update: { lastError: error.slice(0, 500) } });
}

export { site };
