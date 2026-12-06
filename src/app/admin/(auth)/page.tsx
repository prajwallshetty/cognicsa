import { redirect } from "next/navigation";
import { databaseStatus, db } from "@/lib/prisma";
import { currentUser } from "@/lib/auth/session";
import { encryptionConfigured } from "@/lib/crypto";
import { LoginForm } from "./login/login-form";
import { DbNotReady, Shell } from "./shell";

export const metadata = { title: "Admin sign in" };

/** /admin: sign-in for visitors, straight to the dashboard for administrators. */
export default async function AdminEntry() {
  const status = await databaseStatus();
  if (status.state !== "ok") return <Shell><DbNotReady status={status} /><p className="mt-3 text-sm text-muted">Required: <code>DATABASE_URL</code> {process.env.DATABASE_URL ? "✓" : "✗ missing"} · <code>CREDENTIALS_ENCRYPTION_KEY</code> {encryptionConfigured() ? "✓" : "✗ missing"}</p></Shell>;
  if (await currentUser()) redirect("/admin/dashboard");
  if ((await db().user.count()) === 0) redirect("/admin/setup");
  return (
    <Shell>
      <h1 className="font-display text-2xl font-semibold">Sign in</h1>
      <p className="mt-1 text-sm text-muted">Cognicsa admin</p>
      <LoginForm />
    </Shell>
  );
}
