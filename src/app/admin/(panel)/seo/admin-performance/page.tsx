import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import { requirePage } from "@/lib/auth/session";
import { db } from "@/lib/prisma";
import { cacheStats } from "@/lib/cache";
import { flush, SLOW_MS } from "@/lib/perf";
import { Badge, PageTitle, Panel, Stat, Table, td, th } from "@/components/admin/ui";

export const metadata = { title: "Admin performance" };
const ms = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(2)} s` : `${Math.round(n)} ms`);
type Row = { name: string; count: number; avg: number; max: number; slow: number; errors: number };

async function metrics(kind: string, since: Date): Promise<Row[]> {
  const r = await db().perfMetric.groupBy({ by: ["name"], where: { kind, bucket: { gte: since } }, _sum: { count: true, totalMs: true, slow: true, errors: true }, _max: { maxMs: true } });
  return r.map((x) => ({ name: x.name, count: x._sum.count ?? 0, avg: (x._sum.totalMs ?? 0) / Math.max(1, x._sum.count ?? 0), max: x._max.maxMs ?? 0, slow: x._sum.slow ?? 0, errors: x._sum.errors ?? 0 })).sort((a, b) => b.avg - a.avg);
}

async function bundle() {
  try {
    const dir = path.join(process.cwd(), ".next", "static", "chunks");
    const files = (await readdir(dir)).filter((f) => f.endsWith(".js"));
    const sizes = await Promise.all(files.map(async (f) => ({ f, kb: (await stat(path.join(dir, f))).size / 1024 })));
    return { totalKb: sizes.reduce((a, s) => a + s.kb, 0), count: sizes.length, largest: sizes.sort((a, b) => b.kb - a.kb).slice(0, 5) };
  } catch { return null; }
}

/** The reporting window, read once per request (outside render so the component stays pure). */
const window24h = () => { const now = new Date(); return { now, since: new Date(now.getTime() - 24 * 3_600_000) }; };

export default async function AdminPerformancePage() {
  await requirePage("settings.credentials");
  await flush(); // include what this server instance has buffered but not yet written
  const { now, since } = window24h();
  const [dbRows, actions, pages, vitals, jobs, queue, failedAi, bun] = await Promise.all([
    metrics("db", since), metrics("action", since), metrics("page", since), metrics("vital", since),
    db().$queryRaw<{ type: string; n: bigint; avg_ms: number; max_ms: number; failed: bigint }[]>`SELECT type, count(*) n, avg(extract(epoch FROM ("finishedAt" - "startedAt")) * 1000) avg_ms, max(extract(epoch FROM ("finishedAt" - "startedAt")) * 1000) max_ms, count(*) FILTER (WHERE status = 'FAILED') failed FROM "Job" WHERE "finishedAt" >= ${since} AND "startedAt" IS NOT NULL GROUP BY type ORDER BY avg_ms DESC NULLS LAST LIMIT 15`,
    db().job.groupBy({ by: ["status"], _count: true }),
    db().aiUsage.count({ where: { createdAt: { gte: since }, status: { not: "OK" } } }),
    bundle(),
  ]);
  const cache = cacheStats();
  const total = (rows: Row[]) => rows.reduce((a, r) => a + r.count, 0);
  const slowDb = dbRows.filter((r) => r.avg > SLOW_MS.db || r.max > 1000).slice(0, 10);
  const table = (rows: Row[], unit = "") => rows.length ? (
    <Table><thead><tr><th className={th}>Name</th><th className={th}>Calls</th><th className={th}>Average</th><th className={th}>Slowest</th><th className={th}>Slow</th><th className={th}>Failed</th></tr></thead>
      <tbody className="divide-y divide-line">{rows.slice(0, 15).map((r) => <tr key={r.name}><td className={td}><code className="text-xs">{r.name}</code></td><td className={td}>{r.count.toLocaleString("en-IN")}</td><td className={td}>{unit ? `${r.avg.toFixed(1)} ${unit}` : ms(r.avg)}</td><td className={td}>{unit ? `${r.max.toFixed(1)} ${unit}` : ms(r.max)}</td><td className={td}>{r.slow || "—"}</td><td className={td}>{r.errors ? <Badge tone="bad">{r.errors}</Badge> : "—"}</td></tr>)}</tbody></Table>
  ) : <p className="text-sm text-muted">No samples yet. They appear after the admin panel has been used for a minute.</p>;
  return (
    <>
      <PageTitle title="Admin performance" description="Measured in this app, not estimated: database query times, server actions, page loads and Core Web Vitals from real admin sessions in the last 24 hours. Averages and maxima only: percentiles are not stored." />
      <p className="mb-4 text-xs text-muted">Snapshot taken {now.toISOString().slice(0, 19).replace("T", " ")} UTC · reload to refresh · samples are aggregated hourly in the PerfMetric table.</p>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="DB queries (24 h)" value={total(dbRows).toLocaleString("en-IN")} />
        <Stat label="Slow queries (>100 ms)" value={String(dbRows.reduce((a, r) => a + r.slow, 0))} />
        <Stat label="Cache hit rate" value={cache.hitRate == null ? "no data" : `${Math.round(cache.hitRate * 100)}%`} />
        <Stat label="Failed AI requests (24 h)" value={String(failedAi)} />
      </div>
      <Panel title="Core Web Vitals and page load" description="From the browsers of signed-in admins. LCP good ≤ 2500 ms, INP good ≤ 200 ms, CLS×1000 good ≤ 100.">
        {table(vitals)}
        <div className="mt-4">{table(pages)}</div>
      </Panel>
      <Panel title="Server actions (CRUD and buttons)" description="Time from request to result, by permission group." className="mt-4">{table(actions)}</Panel>
      <Panel title={`Database queries — slowest operations${slowDb.length ? "" : " (none above 100 ms average)"}`} description="Prisma operation timings, model.operation." className="mt-4">{table(dbRows)}</Panel>
      <Panel title="Background jobs (24 h)" description="Run time from start to finish, by job type; queue size is live." className="mt-4">
        <p className="mb-3 text-sm">Queue now: {queue.length ? queue.map((q) => `${q._count} ${q.status.toLowerCase()}`).join(" · ") : "empty"}</p>
        {jobs.length ? <Table><thead><tr><th className={th}>Job</th><th className={th}>Runs</th><th className={th}>Average</th><th className={th}>Slowest</th><th className={th}>Failed</th></tr></thead><tbody className="divide-y divide-line">{jobs.map((j) => <tr key={j.type}><td className={td}><code className="text-xs">{j.type}</code></td><td className={td}>{Number(j.n)}</td><td className={td}>{ms(j.avg_ms ?? 0)}</td><td className={td}>{ms(j.max_ms ?? 0)}</td><td className={td}>{Number(j.failed) || "—"}</td></tr>)}</tbody></Table> : <p className="text-sm text-muted">No jobs finished in the last 24 hours.</p>}
      </Panel>
      <Panel title="Cache" description="In-process cache for expensive summaries (this server instance, since it started). Entries expire and are invalidated when their data changes." className="mt-4">
        <p className="text-sm">{cache.entries} entries · {cache.hits}/{cache.total} lookups served from cache.</p>
        {cache.byName.length > 0 && <ul className="mt-2 text-xs text-muted">{cache.byName.map((c) => <li key={c.name}><code>{c.name}</code>: {c.hit} hit · {c.stale} stale-served · {c.miss} miss</li>)}</ul>}
      </Panel>
      <Panel title="Client JavaScript bundle" className="mt-4">
        {bun ? <><p className="text-sm">{Math.round(bun.totalKb).toLocaleString("en-IN")} KB across {bun.count} chunks (uncompressed, all routes).</p><ul className="mt-2 text-xs text-muted">{bun.largest.map((l) => <li key={l.f}><code>{l.f}</code> {Math.round(l.kb)} KB</li>)}</ul></> : <p className="text-sm text-muted">Bundle files are not present (development mode or not built).</p>}
      </Panel>
    </>
  );
}
