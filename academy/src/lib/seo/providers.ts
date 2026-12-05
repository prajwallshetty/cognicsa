import "server-only";
import { getSecret } from "@/lib/credentials";

/**
 * Optional data providers. Search volume and difficulty are ONLY ever shown
 * when one of these returns them; nothing is estimated or invented.
 */
const DFS = () => (process.env.DATAFORSEO_BASE_URL ?? "https://api.dataforseo.com").replace(/\/$/, "");
const TAVILY = () => (process.env.TAVILY_BASE_URL ?? "https://api.tavily.com").replace(/\/$/, "");

/** DataForSEO credential is stored as "login:password". */
async function dfsAuth() {
  const s = await getSecret("dataforseo");
  return s ? `Basic ${Buffer.from(s).toString("base64")}` : null;
}

export async function keywordMetricsAvailable() {
  return Boolean(await dfsAuth());
}

async function dfs(path: string, body: unknown, auth: string) {
  const res = await fetch(`${DFS()}${path}`, { method: "POST", headers: { Authorization: auth, "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(60_000) });
  const j = await res.json();
  if (!res.ok || (j.status_code && j.status_code >= 40000)) throw new Error(j.status_message ?? `HTTP ${res.status}`);
  return j;
}

/** Monthly search volume (Google Ads data) and keyword difficulty for India. Returns only terms the provider answered for. */
export async function fetchKeywordMetrics(terms: string[]): Promise<Map<string, { volume: number | null; difficulty: number | null }>> {
  const auth = await dfsAuth();
  const out = new Map<string, { volume: number | null; difficulty: number | null }>();
  if (!auth || !terms.length) return out;
  const loc = { location_code: 2356, language_code: "en" }; // India
  const vol = await dfs("/v3/keywords_data/google_ads/search_volume/live", [{ keywords: terms.slice(0, 700), ...loc }], auth);
  for (const r of (vol.tasks?.[0]?.result ?? []) as { keyword: string; search_volume: number | null }[]) out.set(r.keyword.toLowerCase(), { volume: r.search_volume ?? null, difficulty: null });
  try {
    const diff = await dfs("/v3/dataforseo_labs/google/bulk_keyword_difficulty/live", [{ keywords: terms.slice(0, 1000), ...loc }], auth);
    for (const r of (diff.tasks?.[0]?.result?.[0]?.items ?? []) as { keyword: string; keyword_difficulty: number | null }[]) {
      const cur = out.get(r.keyword.toLowerCase()) ?? { volume: null, difficulty: null };
      out.set(r.keyword.toLowerCase(), { ...cur, difficulty: r.keyword_difficulty ?? null });
    }
  } catch {
    // Difficulty is optional; volume alone is still useful.
  }
  return out;
}

export type Source = { title: string; url: string; snippet: string };

export async function researchAvailable() {
  return Boolean(await getSecret("tavily"));
}

/** Web research through Tavily. Returns [] when no provider is connected (the article is then flagged as unsourced). */
export async function searchSources(query: string, max = 6): Promise<Source[]> {
  const key = await getSecret("tavily");
  if (!key) return [];
  const res = await fetch(`${TAVILY()}/search`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query, max_results: max, search_depth: "advanced", include_answer: false }),
    signal: AbortSignal.timeout(60_000),
  });
  const j = await res.json();
  if (!res.ok) throw new Error(j.detail?.error ?? j.error ?? `HTTP ${res.status}`);
  return ((j.results ?? []) as { title: string; url: string; content: string }[]).map((r) => ({ title: r.title, url: r.url, snippet: r.content.slice(0, 700) }));
}

export async function testProviderKey(provider: "dataforseo" | "tavily"): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    if (provider === "tavily") {
      const key = await getSecret("tavily");
      if (!key) return { ok: false, error: "No key stored." };
      const res = await fetch(`${TAVILY()}/search`, { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify({ query: "test", max_results: 1 }), signal: AbortSignal.timeout(20_000) });
      return res.ok ? { ok: true } : { ok: false, error: `HTTP ${res.status}` };
    }
    const auth = await dfsAuth();
    if (!auth) return { ok: false, error: "No credentials stored." };
    const res = await fetch(`${DFS()}/v3/appendix/user_data`, { headers: { Authorization: auth }, signal: AbortSignal.timeout(20_000) });
    return res.ok ? { ok: true } : { ok: false, error: `HTTP ${res.status}` };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}
