import { requirePage } from "@/lib/auth/session";
import { db } from "@/lib/prisma";
import { roleLabels, type Role } from "@/lib/auth/permissions";
import { ActionForm, Submit } from "@/components/admin/forms";
import { PageTitle, Panel, fieldCls, labelCls } from "@/components/admin/ui";
import { createUser, updateUser } from "./actions";

const roleOptions = (Object.keys(roleLabels) as Role[]).map((r) => <option key={r} value={r}>{roleLabels[r]}</option>);

export default async function UsersPage() {
  await requirePage("settings.users");
  const users = await db().user.findMany({ orderBy: { createdAt: "asc" } });
  return (
    <>
      <PageTitle title="Users and roles" description="Super Admin: everything. SEO Manager: keywords, audits, optimizer, reports and drafting. Content Manager: drafting, review and publishing. Editor: edit assigned content and submit for review." />
      <Panel title="Add a user">
        <ActionForm action={createUser} resetOnSuccess className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
          <div><label className={labelCls} htmlFor="n">Name</label><input id="n" name="name" required className={fieldCls} /></div>
          <div><label className={labelCls} htmlFor="e">Email</label><input id="e" name="email" type="email" required className={fieldCls} /></div>
          <div><label className={labelCls} htmlFor="r">Role</label><select id="r" name="role" defaultValue="EDITOR" className={fieldCls}>{roleOptions}</select></div>
          <div><label className={labelCls} htmlFor="p">Password (12+)</label><input id="p" name="password" type="password" minLength={12} required autoComplete="new-password" className={fieldCls} /></div>
          <Submit>Add</Submit>
        </ActionForm>
      </Panel>
      <Panel title="Team" className="mt-4">
        <ul className="divide-y divide-line">{users.map((u) => (
          <li key={u.id} className="py-3">
            <ActionForm action={updateUser} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_11rem_12rem_auto_auto] lg:items-end">
              <input type="hidden" name="id" value={u.id} />
              <div><p className="font-medium">{u.name}</p><p className="text-xs text-muted">{u.email}{u.lastLoginAt ? ` · last login ${u.lastLoginAt.toISOString().slice(0, 10)}` : " · never signed in"}</p></div>
              <select name="role" defaultValue={u.role} aria-label={`Role of ${u.name}`} className={fieldCls}>{roleOptions}</select>
              <input name="password" type="password" placeholder="New password (optional)" autoComplete="new-password" aria-label={`New password for ${u.name}`} className={fieldCls} />
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={u.active} />Active</label>
              <Submit variant="secondary">Save</Submit>
            </ActionForm>
          </li>))}</ul>
      </Panel>
    </>
  );
}
