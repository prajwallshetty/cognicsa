import Link from "next/link";
import { requirePage } from "@/lib/auth/session";
import { can, type Role } from "@/lib/auth/permissions";
import { PageTitle, Panel } from "@/components/admin/ui";

export const metadata = { title: "Settings" };

export default async function SettingsHome() {
  const user = await requirePage("seo.view");
  const role = user.role as Role;
  const items = [
    ["/admin/settings/integrations", "Integrations", "Database health, LLM providers and models, Google (Search Console, GA4), keyword and research providers.", "seo.view"],
    ["/admin/settings/environment", "Environment", "Every environment variable the application reads: set or missing, valid or not, and how to fix it.", "settings.credentials"],
    ["/admin/seo/growth/settings", "Autonomy & limits", "How much the SEO Growth Engine may do without approval.", "growth.manage"],
    ["/admin/seo/automations", "Automation", "Scheduled workflows and job history.", "seo.view"],
    ["/admin/users", "Admin users", "Create administrators and assign roles.", "settings.users"],
  ] as const;
  return (
    <>
      <PageTitle title="Settings" description="Configuration for the whole admin panel. Secrets are encrypted on the server and never shown." />
      <div className="grid gap-4 sm:grid-cols-2">
        {items.filter(([, , , c]) => can(role, c)).map(([h, t, d]) => <Link key={h} href={h} className="block"><Panel title={t} description={d} className="h-full transition-shadow hover:shadow-md"><span className="text-sm text-royal">Open →</span></Panel></Link>)}
      </div>
    </>
  );
}
