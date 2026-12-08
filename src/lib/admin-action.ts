import "server-only";
import { unstable_rethrow } from "next/navigation";
import { requireUser, type AdminUser } from "@/lib/auth/session";
import { record } from "@/lib/perf";
import type { Capability } from "@/lib/auth/permissions";

export type Res = { ok?: string; error?: string; data?: unknown } | null;

/** Wraps a server action: authenticates, checks the capability, and converts failures into form-friendly messages. */
export async function guard(cap: Capability, fn: (user: AdminUser) => Promise<string | { ok: string; data?: unknown }>): Promise<Res> {
  const t0 = performance.now();
  try {
    const user = await requireUser(cap);
    const r = await fn(user);
    record("action", cap, performance.now() - t0);
    return typeof r === "string" ? { ok: r } : r;
  } catch (e) {
    unstable_rethrow(e);
    record("action", cap, performance.now() - t0, true);
    return { error: e instanceof Error ? e.message : "Something went wrong." };
  }
}

export const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
