import type { DbStatus } from "@/lib/prisma";
export function Shell({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10"><div className="rounded-[var(--radius-xl)] border border-line bg-white p-7 shadow-soft">{children}</div></main>;
}

export function DbNotReady({ status }: { status: DbStatus }) {
  if (status.state === "missing") return <DbMissing />;
  return (
    <div className="rounded-[var(--radius-sm)] border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
      {status.state === "not-migrated" ? (
        <>
          <p className="font-semibold">The database is connected but its tables have not been created.</p>
          <p className="mt-1">Apply the migrations from the project root with <code>npm run db:migrate</code> (runs <code>prisma migrate deploy</code>; it only adds tables and never deletes data), then reload this page.</p>
        </>
      ) : (
        <>
          <p className="font-semibold">The database could not be reached.</p>
          <p className="mt-1">Check <code>DATABASE_URL</code> in the deployment environment and that the database accepts connections from this server.{status.detail ? ` (${status.detail})` : ""}</p>
        </>
      )}
    </div>
  );
}

export function DbMissing() {
  return (
    <>
      <h1 className="font-display text-2xl font-semibold">Database not configured</h1>
      <p className="mt-3 text-sm leading-relaxed text-muted">The admin panel needs PostgreSQL. Set <code>DATABASE_URL</code> and <code>CREDENTIALS_ENCRYPTION_KEY</code>, run <code>npm run db:migrate</code>, then reload this page. See <code>docs/ADMIN-AND-SEO-ENGINE.md</code>.</p>
    </>
  );
}
