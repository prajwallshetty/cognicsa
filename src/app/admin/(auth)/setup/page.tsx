import { redirect } from "next/navigation";
import { databaseStatus, db } from "@/lib/prisma";
import { ActionForm, Submit } from "@/components/admin/forms";
import { fieldCls, labelCls } from "@/components/admin/ui";
import { Shell } from "../shell";
import { createFirstAdmin } from "./actions";

export default async function SetupPage() {
  if ((await databaseStatus()).state !== "ok") redirect("/admin");
  if ((await db().user.count()) > 0) redirect("/admin");
  return (
    <Shell>
      <h1 className="font-display text-2xl font-semibold">Create the Super Admin</h1>
      <p className="mt-1 text-sm text-muted">One-time setup. You need the <code>ADMIN_SETUP_TOKEN</code> configured on the server.</p>
      <ActionForm action={createFirstAdmin} className="mt-6 space-y-4">
        <div><label className={labelCls} htmlFor="name">Name</label><input id="name" name="name" required className={fieldCls} autoComplete="name" /></div>
        <div><label className={labelCls} htmlFor="email">Email</label><input id="email" name="email" type="email" required className={fieldCls} autoComplete="username" /></div>
        <div><label className={labelCls} htmlFor="password">Password (12+ characters)</label><input id="password" name="password" type="password" minLength={12} required className={fieldCls} autoComplete="new-password" /></div>
        <div><label className={labelCls} htmlFor="token">Setup token</label><input id="token" name="token" type="password" required className={fieldCls} autoComplete="off" /></div>
        <Submit className="w-full">Create Super Admin</Submit>
      </ActionForm>
    </Shell>
  );
}
