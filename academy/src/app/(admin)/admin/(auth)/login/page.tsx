import { redirect } from "next/navigation";
import { db, hasDb } from "@/lib/db";
import { currentUser } from "@/lib/auth/session";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  if (!hasDb) return <Shell><DbMissing /></Shell>;
  if (await currentUser()) redirect("/admin/seo");
  if ((await db().user.count()) === 0) redirect("/admin/setup");
  return (
    <Shell>
      <h1 className="font-display text-2xl font-semibold">Sign in</h1>
      <p className="mt-1 text-sm text-muted">Cognicsa Academy admin · SEO Engine</p>
      <LoginForm />
    </Shell>
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10"><div className="rounded-[var(--radius-xl)] border border-line bg-white p-7 shadow-soft">{children}</div></main>;
}

function DbMissing() {
  return (
    <>
      <h1 className="font-display text-2xl font-semibold">Database not configured</h1>
      <p className="mt-3 text-sm leading-relaxed text-muted">The admin panel needs PostgreSQL. Set <code>DATABASE_URL</code> and <code>CREDENTIALS_ENCRYPTION_KEY</code>, run <code>npm run db:migrate</code>, then reload this page. See <code>academy/README.md</code>.</p>
    </>
  );
}
