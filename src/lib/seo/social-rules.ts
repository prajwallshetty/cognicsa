export const NETWORKS = [
  { key: "linkedin", label: "LinkedIn", re: /linkedin|lnkd\.in/i },
  { key: "instagram", label: "Instagram", re: /instagram/i },
] as const;
export const networkOf = (source: string) => NETWORKS.find((n) => n.re.test(source))?.key ?? null;

/** Campaign-tagged link for a post or profile bio. Campaign names are plain slugs; no personal data is ever put in a URL. */
export function socialCampaignUrl(network: (typeof NETWORKS)[number]["key"], campaign: string, path = "/", origin = "https://cognicsa.com") {
  const u = new URL(path, origin);
  u.searchParams.set("utm_source", network);
  u.searchParams.set("utm_medium", "social");
  u.searchParams.set("utm_campaign", campaign.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "profile");
  return u.toString();
}

