"use client";

import { ActionForm, Submit } from "@/components/admin/forms";
import { fieldCls, labelCls } from "@/components/admin/ui";
import { login } from "./actions";

export function LoginForm() {
  return (
    <ActionForm action={login} className="mt-6 space-y-4">
      <div>
        <label className={labelCls} htmlFor="passkey">6-digit passkey</label>
        <input id="passkey" name="passkey" type="password" inputMode="numeric" pattern="\d{6}" maxLength={6} required autoFocus autoComplete="one-time-code" className={`${fieldCls} tracking-[0.4em]`} />
      </div>
      <Submit className="w-full" pendingText="Signing in…">Sign in</Submit>
    </ActionForm>
  );
}
