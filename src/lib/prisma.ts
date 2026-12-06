import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

/** True when a database is configured. The public site still builds and runs without one. */
export const hasDb = Boolean(process.env.DATABASE_URL);

const g = globalThis as unknown as { __prisma?: PrismaClient };

export function db(): PrismaClient {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set.");
  return (g.__prisma ??= new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 5_000 }) }));
}

export type DbStatus = { state: "missing" | "unreachable" | "not-migrated" | "ok"; detail?: string };

/**
 * Whether the database can serve the admin panel: configured, reachable and migrated (`npm run db:migrate`).
 * Never throws, so callers can show setup guidance instead of an error page.
 */
export async function databaseStatus(): Promise<DbStatus> {
  if (!hasDb) return { state: "missing" };
  try {
    const rows = await db().$queryRaw<{ t: string | null }[]>`SELECT to_regclass('public."User"')::text AS t`;
    return rows[0]?.t ? { state: "ok" } : { state: "not-migrated" };
  } catch (e) {
    return { state: "unreachable", detail: e instanceof Error ? e.message.split("\n").filter(Boolean).slice(-1)[0]?.slice(0, 200) : undefined };
  }
}
