import { requirePage } from "@/lib/auth/session";
import { can, type Role } from "@/lib/auth/permissions";
import { getCmsSettings } from "@/lib/cms/settings";
import { PageTitle } from "@/components/admin/ui";
import { SettingsEditor } from "./editor";

export default async function Page() {
  const u = await requirePage("cms.view");
  const s = await getCmsSettings();
  return (<><PageTitle title="Site settings" description="Public contact details, footer and announcements. Environment variables and credentials are never editable here." /><SettingsEditor initial={s} group="all" canEdit={can(u.role as Role, "cms.settings")} /></>);
}
