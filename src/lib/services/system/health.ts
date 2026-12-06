import "server-only";
import { readdir } from "node:fs/promises";
import path from "node:path";
import { Client } from "pg";
import { db, hasDb } from "@/lib/prisma";

/** Removes anything that looks like a connection string or password from an error message. */
export function redact(message: string, url = process.env.DATABASE_URL): string {
  let m = message;
  if (url) {
    m = m.split(url).join("[connection string]");
    try { const u = new URL(url); if (u.password) m = m.split(decodeURIComponent(u.password)).join("***").split(u.password).join("***"); } catch {}
  }
  return m.replace(/postgres(?:ql)?:\/\/[^\s'"]+/gi, "[connection string]").slice(0, 300);
}

export function describeUrl(url: string): { provider: string; host: string; ssl: boolean } | null {
  try {
    const u = new URL(url);
    if (!/^postgres(ql)?:$/.test(u.protocol)) return null;
    const h = u.hostname;
    const provider = /supabase\./.test(h) ? "Supabase" : /neon\.tech/.test(h) ? "Neon" : /rds\.amazonaws\.com/.test(h) ? "Amazon RDS" : /railway\./.test(h) ? "Railway" : /render\.com/.test(h) ? "Render" : /azure\./.test(h) ? "Azure" : /(^|\.)(localhost|127\.0\.0\.1)$|^localhost$/.test(h) ? "Local / self-hosted" : "PostgreSQL";
    return { provider, host: `${h}${u.port ? `:${u.port}` : ""}`, ssl: /sslmode=(require|verify)/.test(u.search) || /ssl=true/.test(u.search) };
  } catch { return null; }
}

export type PgProbe = { ok: true; version: string; latencyMs: number; migrations: MigrationState | null } | { ok: false; error: string };
export type MigrationState = { applied: number; local: number | null; pending: string[] | null; failed: string[]; lastApplied: string | null };

async function localMigrations(): Promise<string[] | null> {
  try { return (await readdir(path.join(process.cwd(), "prisma", "migrations"), { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name).sort(); } catch { return null; }
}

/** Connects with the `pg` driver directly (independent of Prisma) and reads the server version and Prisma's migration table. Read-only. */
export async function probePostgres(url: string, timeoutMs = 8000): Promise<PgProbe> {
  const started = Date.now();
  const client = new Client({ connectionString: url, connectionTimeoutMillis: timeoutMs, query_timeout: timeoutMs, statement_timeout: timeoutMs });
  try {
    await client.connect();
    const v = await client.query("SHOW server_version");
    let migrations: MigrationState | null = null;
    const t = await client.query("SELECT to_regclass('public._prisma_migrations') AS t");
    const local = await localMigrations();
    if (t.rows[0].t) {
      const r = await client.query("SELECT migration_name, finished_at, rolled_back_at FROM _prisma_migrations ORDER BY migration_name");
      const done = new Set<string>(r.rows.filter((x) => x.finished_at && !x.rolled_back_at).map((x) => x.migration_name));
      migrations = { applied: done.size, local: local?.length ?? null, pending: local ? local.filter((n) => !done.has(n)) : null, failed: r.rows.filter((x) => !x.finished_at && !x.rolled_back_at).map((x) => x.migration_name), lastApplied: [...done].at(-1) ?? null };
    } else migrations = { applied: 0, local: local?.length ?? null, pending: local, failed: [], lastApplied: null };
    return { ok: true, version: String(v.rows[0].server_version), latencyMs: Date.now() - started, migrations };
  } catch (e) {
    return { ok: false, error: redact(e instanceof Error ? e.message : String(e), url) };
  } finally {
    await client.end().catch(() => {});
  }
}

export type DbHealth = {
  configured: boolean; provider: string | null; host: string | null; ssl: boolean;
  postgres: PgProbe | null; prisma: { ok: boolean; error?: string; latencyMs?: number } | null; lastOkAt: string | null;
};

/** Live database health: PostgreSQL via the `pg` driver, Prisma via a trivial query. Records the last successful check. */
export async function dbHealth(): Promise<DbHealth> {
  const url = process.env.DATABASE_URL;
  if (!url || !hasDb) return { configured: false, provider: null, host: null, ssl: false, postgres: null, prisma: null, lastOkAt: null };
  const d = describeUrl(url);
  const [postgres, prisma] = await Promise.all([
    probePostgres(url),
    (async () => { const t = Date.now(); try { await db().$queryRaw`SELECT 1`; return { ok: true, latencyMs: Date.now() - t }; } catch (e) { return { ok: false, error: redact(e instanceof Error ? e.message : String(e)) }; } })(),
  ]);
  let lastOkAt: string | null = null;
  try {
    if (postgres.ok && prisma.ok) { lastOkAt = new Date().toISOString(); await db().setting.upsert({ where: { key: "db_health" }, create: { key: "db_health", value: { lastOkAt } }, update: { value: { lastOkAt } } }); }
    else lastOkAt = ((await db().setting.findUnique({ where: { key: "db_health" } }))?.value as { lastOkAt?: string } | null)?.lastOkAt ?? null;
  } catch {}
  return { configured: true, provider: d?.provider ?? null, host: d?.host ?? null, ssl: d?.ssl ?? false, postgres, prisma, lastOkAt };
}
