import "server-only";

/**
 * Small in-process memo cache for expensive, non-user-specific admin reads (dashboard summaries, keyword analysis, reports).
 *  - TTL per entry, tag-based invalidation, and in-flight de-duplication (concurrent callers share one computation).
 *  - Stale-while-revalidate: after `ttl` but within `staleMs`, the old value is returned immediately and refreshed in the background.
 *  - Counters feed the admin Performance page (hit rate).
 * No Redis is configured in this project, so this is per server instance; every entry also expires, so a second instance
 * can be at most `ttl + staleMs` behind. Never use it for session, permission or other user-specific data.
 */
type Entry = { value: unknown; at: number; ttl: number; stale: number; tags: string[]; refreshing?: boolean };
type Memo = { store: Map<string, Entry>; inflight: Map<string, Promise<unknown>>; stats: Record<string, { hit: number; stale: number; miss: number }> };
const g = globalThis as unknown as { __memo?: Memo };
const m: Memo = (g.__memo ??= { store: new Map(), inflight: new Map(), stats: {} });
const MAX_ENTRIES = 500;

const stat = (name: string) => (m.stats[name] ??= { hit: 0, stale: 0, miss: 0 });
const nameOf = (key: string) => key.split(":")[0];

async function compute<T>(key: string, fn: () => Promise<T>, ttl: number, stale: number, tags: string[]): Promise<T> {
  const running = m.inflight.get(key) as Promise<T> | undefined;
  if (running) return running;
  const p = fn().then((value) => {
    if (m.store.size >= MAX_ENTRIES) m.store.delete(m.store.keys().next().value as string);
    m.store.set(key, { value, at: Date.now(), ttl, stale, tags });
    return value;
  }).finally(() => m.inflight.delete(key));
  m.inflight.set(key, p);
  return p;
}

export async function memo<T>(key: string, fn: () => Promise<T>, opts: { ttlMs: number; staleMs?: number; tags?: string[] }): Promise<T> {
  const { ttlMs, staleMs = 0, tags = [] } = opts;
  const e = m.store.get(key);
  const age = e ? Date.now() - e.at : Infinity;
  const s = stat(nameOf(key));
  if (e && age < ttlMs) { s.hit++; return e.value as T; }
  if (e && age < ttlMs + staleMs) {
    s.stale++;
    if (!e.refreshing) { e.refreshing = true; void compute(key, fn, ttlMs, staleMs, tags).catch(() => { e.refreshing = false; }); }
    return e.value as T;
  }
  s.miss++;
  return compute(key, fn, ttlMs, staleMs, tags);
}

/** When the cached value for `key` was computed, if it is cached. */
export function cachedAt(key: string): Date | null {
  const e = m.store.get(key);
  return e ? new Date(e.at) : null;
}

/**
 * Marks every entry carrying a tag as out of date (call after the data it summarises changes). Entries with a stale window are
 * still served once while a background refresh runs, so the write that triggered this is never made to wait for a recompute;
 * entries without one are dropped. Pass `hard` to drop everything immediately (use for anything that must never be stale).
 */
export function invalidate(opts: { hard?: boolean } | string, ...tags: string[]) {
  const hard = typeof opts === "object" && !!opts.hard;
  const all = typeof opts === "string" ? [opts, ...tags] : tags;
  for (const [k, e] of m.store) {
    if (!e.tags.some((t: string) => all.includes(t))) continue;
    if (hard || !e.stale) m.store.delete(k); else e.at = Math.min(e.at, Date.now() - e.ttl - 1);
  }
}

export function cacheStats() {
  const rows = Object.entries(m.stats).map(([name, s]) => ({ name, ...s, hitRate: s.hit + s.stale + s.miss ? (s.hit + s.stale) / (s.hit + s.stale + s.miss) : 0 }));
  const hits = rows.reduce((a, r) => a + r.hit + r.stale, 0), total = rows.reduce((a, r) => a + r.hit + r.stale + r.miss, 0);
  return { entries: m.store.size, hits, total, hitRate: total ? hits / total : null, byName: rows };
}
