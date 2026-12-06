import "server-only";
import { createHmac, randomBytes } from "node:crypto";
import { db, hasDb } from "@/lib/prisma";

const SEARCH = /(^|\.)(google|bing|duckduckgo|yahoo|ecosia|baidu|yandex|brave|startpage)\./i;
const SOCIAL = /(^|\.)(facebook|instagram|linkedin|lnkd|twitter|x|t|youtube|youtu|reddit|pinterest|whatsapp|wa|telegram|quora|threads)\.(com|co|me|be|in|ly)$/i;
const PAID_MEDIUM = /^(cpc|ppc|paid|paidsearch|paid-search|paid_social|paid-social|display|cpm|banner|retargeting)$/i;
const clean = (v?: string | null) => (v ?? "").trim().toLowerCase().replace(/[^a-z0-9_.\- +%]/g, "").slice(0, 60) || undefined;

/** Channel of the first visit in the session: paid > social > organic > referral > direct. Based on UTM tags first, then the referrer host. */
export function classifyChannel(a: { referrerHost?: string; medium?: string; source?: string }): string {
  const m = a.medium ?? "", host = a.referrerHost ?? "";
  if (PAID_MEDIUM.test(m)) return "paid";
  if (/social/i.test(m) || (a.source && SOCIAL.test(`${a.source}.com`)) || (host && SOCIAL.test(host))) return "social";
  if (m === "organic" || (host && SEARCH.test(host))) return "organic";
  if (host) return "referral";
  if (m || a.source) return "other";
  return host === "" && a.referrerHost === "direct" ? "direct" : "unknown";
}

/** One-way keyed hash used only to recognise repeat submissions by the same phone/e-mail. Never returned to the UI. */
export function contactHash(phone?: string, email?: string): string | null {
  const key = process.env.CREDENTIALS_ENCRYPTION_KEY;
  if (!key) return null;
  const digits = (phone ?? "").replace(/\D/g, "").slice(-10);
  const id = digits.length >= 8 ? `p:${digits}` : email ? `e:${email.trim().toLowerCase()}` : "";
  return id ? createHmac("sha256", key).update("lead-dedupe:" + id).digest("hex").slice(0, 20) : null;
}

/** Records that an enquiry happened (no name, e-mail or phone) and returns a reference to include in the delivered enquiry. */
export async function recordLead(a: { kind: string; course?: string; page?: string; referrer?: string; utm?: { source?: string; medium?: string; campaign?: string }; contact?: { phone?: string; email?: string } }): Promise<string | null> {
  if (!hasDb) return null;
  try {
    let referrerHost: string | undefined;
    if (a.referrer === "direct") referrerHost = "direct";
    else if (a.referrer) { try { referrerHost = new URL(a.referrer).hostname; } catch { referrerHost = a.referrer.slice(0, 80); } }
    const utm = { source: clean(a.utm?.source), medium: clean(a.utm?.medium), campaign: clean(a.utm?.campaign) };
    const channel = classifyChannel({ referrerHost: referrerHost === "direct" ? undefined : referrerHost, medium: utm.medium, source: utm.source });
    const ref = `L-${randomBytes(4).toString("hex").toUpperCase()}`;
    await db().lead.create({ data: { ref, kind: a.kind, course: a.course?.slice(0, 80), page: a.page?.slice(0, 200), channel: channel === "unknown" && referrerHost === "direct" ? "direct" : channel, utmSource: utm.source, utmMedium: utm.medium, utmCampaign: utm.campaign, contactHash: contactHash(a.contact?.phone, a.contact?.email) } });
    return ref;
  } catch { return null; }
}

/** A lead whose enquiry could not be delivered is removed, so counts reflect real enquiries only. */
export async function discardLead(ref: string | null) {
  if (ref) await db().lead.deleteMany({ where: { ref } }).catch(() => {});
}
