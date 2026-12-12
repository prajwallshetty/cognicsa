import { trackingConfig } from "@/lib/tracking-config";
import { Analytics } from "./analytics";

/** Server part: resolves which tags to load (admin setting, then environment) and hands them to the client loader. */
export async function AnalyticsLoader() {
  const { ids } = await trackingConfig();
  return <Analytics ids={ids} />;
}
