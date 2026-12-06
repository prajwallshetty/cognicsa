"use client";

import { useState } from "react";
import { ActionForm, Submit } from "@/components/admin/forms";
import { fieldCls, labelCls } from "@/components/admin/ui";
import { login } from "./actions";

/** Keeps the email field filled after a failed attempt (React resets uncontrolled fields after a form action). */
export function LoginForm() {
  const [email, setEmail] = useState("");
  return (
    <ActionForm action={login} className="mt-6 space-y-4">
      <div><label className={labelCls} htmlFor="email">Email</label><input id="email" name="email" type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} className={fieldCls} /></div>
      <div><label className={labelCls} htmlFor="password">Password</label><input id="password" name="password" type="password" required autoComplete="current-password" className={fieldCls} /></div>
      <Submit className="w-full" pendingText="Signing in…">Sign in</Submit>
    </ActionForm>
  );
}
