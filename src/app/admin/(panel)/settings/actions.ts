"use server";

import { revalidatePath } from "next/cache";
import { audit } from "@/lib/auth/session";
import { guard, str, type Res } from "@/lib/admin-action";
import { removeSecret, setSecret } from "@/lib/credentials";
import { runNow } from "@/lib/services/jobs/run-now";
import { describeUrl, probePostgres } from "@/lib/services/system/health";
import { envReport } from "@/lib/services/system/env";
import { throttle } from "@/lib/services/system/throttle";

const done = () => { for (const p of ["/admin/settings/integrations", "/admin/settings/environment", "/admin/dashboard"]) revalidatePath(p); };

export async function saveGoogleClient(_p: Res, fd: FormData): Promise<Res> {
  return guard("settings.credentials", async (u) => {
    const id = str(fd, "clientId"), secret = str(fd, "clientSecret");
    if (!/^[\w.-]+\.apps\.googleusercontent\.com$/.test(id)) throw new Error("The client ID should end in .apps.googleusercontent.com.");
    if (secret.length < 8) throw new Error("Enter the client secret.");
    await setSecret("google_client", JSON.stringify({ id, secret }), { clientId: id });
    await audit(u, "credential.save", "Credential", "google_client");
    done();
    return "OAuth client saved (secret encrypted). It is verified when you press “Connect Google account”.";
  });
}

export async function removeGoogleClient(): Promise<Res> {
  return guard("settings.credentials", async (u) => { await removeSecret("google_client"); await audit(u, "credential.remove", "Credential", "google_client"); done(); return "OAuth client removed."; });
}

/**
 * Tests a candidate PostgreSQL URL from the server. The URL is used for this one request only: it is never stored,
 * logged, echoed back or written to the audit log (only its host). Changing the live database still means setting DATABASE_URL in the hosting environment.
 */
export async function testDatabaseUrl(_p: Res, fd: FormData): Promise<Res> {
  return guard("settings.credentials", async (u) => {
    throttle(`dburl:${u.id}`, 6, 60_000);
    const url = str(fd, "url");
    const d = describeUrl(url);
    if (!d) throw new Error("Enter a PostgreSQL URL starting with postgresql://");
    const r = await probePostgres(url, 8000);
    await audit(u, "settings.db_url_test", "Database", d.host, { ok: r.ok });
    if (!r.ok) throw new Error(`Connection failed: ${r.error}`);
    const m = r.migrations;
    const mig = m ? (m.failed.length ? `FAILED migration(s): ${m.failed.join(", ")}.` : m.pending?.length ? `${m.pending.length} migration(s) would be pending — run \`npm run db:migrate\` against it (non-destructive).` : m.applied === 0 ? "No Prisma migrations applied yet — run `npm run db:migrate`." : `${m.applied} migrations applied, none pending.`) : "";
    return `Connected to ${d.provider} (${d.host}) · PostgreSQL ${r.version} · ${r.latencyMs} ms. ${mig} This URL was not saved. To switch, set DATABASE_URL in your hosting environment and restart.`;
  });
}

export async function validateEnvironment(): Promise<Res> {
  return guard("settings.credentials", async (u) => {
    throttle(`env:${u.id}`, 10, 60_000);
    const r = await envReport({ validate: true });
    await audit(u, "settings.env_validate");
    done();
    const bad = r.rows.filter((x) => x.set && x.valid === false).length;
    return r.ready.requiredMissing.length ? `Missing required: ${r.ready.requiredMissing.join(", ")}.` : bad ? `${bad} variable(s) are set but look invalid.` : "All required variables are set and valid.";
  });
}

export async function retestAll(): Promise<Res> {
  return guard("settings.credentials", async (u) => {
    throttle(`retest:${u.id}`, 4, 60_000);
    const msg = await runNow("integration_health");
    await audit(u, "sync.integration_health");
    done();
    return msg;
  });
}
