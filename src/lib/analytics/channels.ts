/** Maps GA4 default channel groups into the buckets the dashboard reports. */
export const bucketOf = (channel: string): "organic" | "direct" | "referral" | "social" | "paid" | "email" | "other" => {
  if (/^(paid|display|cross-network|affiliates)/i.test(channel)) return "paid";
  if (/social/i.test(channel)) return "social";
  if (/^organic search/i.test(channel)) return "organic";
  if (/^direct/i.test(channel)) return "direct";
  if (/^referral/i.test(channel)) return "referral";
  if (/^email/i.test(channel)) return "email";
  return "other";
};
export const bucketLabels: Record<string, string> = { organic: "Google / organic search", direct: "Direct", referral: "Referral websites", social: "Social media", paid: "Paid campaigns", email: "Email", other: "Other / unassigned", unknown: "Unknown (no referrer data)" };
export const QUALIFIED = ["COUNSELLING", "QUALIFIED", "REGISTERED", "ADMITTED"];
export const REGISTERED = ["REGISTERED", "ADMITTED"];
