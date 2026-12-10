import "server-only";
import { getCmsSettings } from "@/lib/cms/settings";
import { site } from "@/lib/site";

export type SocialLink = { label: string; href: string };
const LABELS: Record<string, string> = { linkedin: "LinkedIn", instagram: "Instagram", x: "X", facebook: "Facebook", youtube: "YouTube" };
const ORDER = ["linkedin", "instagram", "x", "facebook", "youtube"] as const;

/**
 * The profile URLs the site publishes. CMS → Settings → Social links wins when a field is filled in; otherwise the
 * verified defaults from `site.ts` (LinkedIn and Instagram) apply. A network with no verified profile is simply absent.
 */
export async function socialProfiles(): Promise<SocialLink[]> {
  const cms = (await getCmsSettings()).social;
  const defaults: Record<string, string> = Object.fromEntries(site.social.map((s) => [s.label.toLowerCase(), s.href]));
  const out: SocialLink[] = [];
  for (const k of ORDER) {
    const href = cms[k] || defaults[k] || "";
    if (/^https:\/\//.test(href)) out.push({ label: LABELS[k], href });
  }
  return out;
}
