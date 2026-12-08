import { requirePage } from "@/lib/auth/session";
import { can, type Role } from "@/lib/auth/permissions";
import { getCmsSettings } from "@/lib/cms/settings";
import { PageTitle } from "@/components/admin/ui";
import { SettingsEditor } from "../settings/editor";

export default async function Page() {
  const u = await requirePage("cms.view");
  const s = await getCmsSettings();
  return (<><PageTitle title="Footer" description="Public contact details, footer and announcements. Environment variables and credentials are never editable here." /><SettingsEditor initial={s} group="footer" canEdit={can(u.role as Role, "cms.settings")} /></>);
}
