import "server-only";

/**
 * Lightweight performance recorder. Timings are aggregated in memory per (hour, kind, name) and flushed to the PerfMetric table
 * in one batched upsert every 30 s, so measuring never adds a write per request. Only durations, counts and error counts are
 * stored: no query text, parameters, user data or URLs with identifiers.
 */
type Agg = { count: number; totalMs: number; maxMs: number; slow: number; errors: number };
type State = { buf: Map<string, Agg & { bucket: number; kind: string; name: string }>; timer?: ReturnType<typeof setInterval>; flushing: boolean; lastFlush?: number };
const g = globalThis as unknown as { __perf?: State };
const st: State = (g.__perf ??= { buf: new Map(), flushing: false });

export const SLOW_MS: Record<string, number> = { db: 100, action: 500, page: 2500, vital: Infinity };
const hour = (t = Date.now()) => Math.floor(t / 3_600_000) * 3_600_000;

export function record(kind: "db" | "action" | "page" | "vital", name: string, ms: number, failed = false) {
  if (st.flushing && kind === "db") return; // never measure our own flush
  if (!Number.isFinite(ms) || ms < 0) return;
  const bucket = hour(), key = `${bucket}|${kind}|${name}`;
  const a = st.buf.get(key) ?? { bucket, kind, name, count: 0, totalMs: 0, maxMs: 0, slow: 0, errors: 0 };
  a.count++; a.totalMs += ms; a.maxMs = Math.max(a.maxMs, ms); if (ms > (SLOW_MS[kind] ?? Infinity)) a.slow++; if (failed) a.errors++;
  st.buf.set(key, a);
  if (!st.timer) { st.timer = setInterval(() => void flush(), 30_000); st.timer.unref?.(); }
}

/** Writes buffered aggregates. Safe to call at any time; failures keep the data for the next attempt. */
export async function flush(): Promise<void> {
  if (st.flushing || !st.buf.size || !process.env.DATABASE_URL) return;
  st.flushing = true;
  const batch = [...st.buf.values()]; st.buf.clear();
  try {
    const { db } = await import("@/lib/prisma");
    const c = db();
    await c.$executeRaw`INSERT INTO "PerfMetric" (id, bucket, kind, name, count, "totalMs", "maxMs", slow, errors)
      SELECT 'pm' || md5(random()::text || clock_timestamp()::text), to_timestamp(b / 1000.0) AT TIME ZONE 'UTC', k, n, c, t, m, s, e
      FROM unnest(${batch.map((x) => x.bucket)}::bigint[], ${batch.map((x) => x.kind)}::text[], ${batch.map((x) => x.name)}::text[], ${batch.map((x) => x.count)}::int[], ${batch.map((x) => x.totalMs)}::float8[], ${batch.map((x) => x.maxMs)}::float8[], ${batch.map((x) => x.slow)}::int[], ${batch.map((x) => x.errors)}::int[]) AS u(b, k, n, c, t, m, s, e)
      ON CONFLICT (bucket, kind, name) DO UPDATE SET count = "PerfMetric".count + EXCLUDED.count, "totalMs" = "PerfMetric"."totalMs" + EXCLUDED."totalMs", "maxMs" = GREATEST("PerfMetric"."maxMs", EXCLUDED."maxMs"), slow = "PerfMetric".slow + EXCLUDED.slow, errors = "PerfMetric".errors + EXCLUDED.errors`;
    st.lastFlush = Date.now();
  } catch {
    for (const x of batch) { const k = `${x.bucket}|${x.kind}|${x.name}`; if (!st.buf.has(k)) st.buf.set(k, x); }
  } finally { st.flushing = false; }
}

/** Times an async function and records it. Re-throws the original error. */
export async function timed<T>(kind: "db" | "action" | "page", name: string, fn: () => Promise<T>): Promise<T> {
  const t = performance.now();
  try { const r = await fn(); record(kind, name, performance.now() - t); return r; }
  catch (e) { record(kind, name, performance.now() - t, true); throw e; }
}

/** Replaces identifiers in a path so metrics group by route, not by record. */
export function routeName(p: string) {
  return p.split("?")[0].split("/").map((s) => (/^c[a-z0-9]{20,}$/.test(s) || /^\d+$/.test(s) || /^[0-9a-f-]{24,}$/i.test(s) ? ":id" : s)).join("/").slice(0, 120) || "/";
}
