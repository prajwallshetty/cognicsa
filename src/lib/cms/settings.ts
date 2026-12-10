import "server-only";
import { cacheLife, cacheTag, updateTag } from "next/cache";
import { db } from "@/lib/prisma";
import { safeUrl } from "./sections";
import { safeRead } from "./safe-read";

export type CmsSettings = {
  name: string; logo: string; favicon: string; defaultImage: string;
  contactEmail: string; phone: string; whatsapp: string; address: string; hours: string;
  social: { linkedin: string; x: string; facebook: string; instagram: string; youtube: string };
  footerText: string; copyright: string;
  announcement: { enabled: boolean; text: string; href: string };
  cta: { label: string; href: string };
};
export const EMPTY_SETTINGS: CmsSettings = { name: "", logo: "", favicon: "", defaultImage: "", contactEmail: "", phone: "", whatsapp: "", address: "", hours: "", social: { linkedin: "", x: "", facebook: "", instagram: "", youtube: "" }, footerText: "", copyright: "", announcement: { enabled: false, text: "", href: "" }, cta: { label: "", href: "" } };
const KEY = "cms_site";
const s = (v: unknown, n: number) => String(v ?? "").replace(/[\u0000<>]/g, "").trim().slice(0, n);
const img = (v: unknown) => (/^(\/media\/[\w/.\-]+|\/[\w/.\-]+|https:\/\/[^\s<>"']+)$/.test(String(v ?? "").trim()) ? String(v).trim().slice(0, 500) : "");

export function cleanSettings(raw: unknown): CmsSettings {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  const soc = (r.social ?? {}) as Record<string, unknown>, ann = (r.announcement ?? {}) as Record<string, unknown>, cta = (r.cta ?? {}) as Record<string, unknown>;
  return {
    name: s(r.name, 80), logo: img(r.logo), favicon: img(r.favicon), defaultImage: img(r.defaultImage),
    contactEmail: /^[^\s@<>"]+@[^\s@<>"]+\.[A-Za-z]{2,}$/.test(String(r.contactEmail ?? "").trim()) ? String(r.contactEmail).trim().slice(0, 200) : "",
    phone: s(r.phone, 30).replace(/[^+()\-\s\d.]/g, ""), whatsapp: s(r.whatsapp, 30).replace(/[^+\d]/g, ""), address: s(r.address, 400), hours: s(r.hours, 120),
    social: { linkedin: safeUrl(soc.linkedin), x: safeUrl(soc.x), facebook: safeUrl(soc.facebook), instagram: safeUrl(soc.instagram), youtube: safeUrl(soc.youtube) },
    footerText: s(r.footerText, 400), copyright: s(r.copyright, 160),
    announcement: { enabled: ann.enabled === true || ann.enabled === "true" || ann.enabled === "on", text: s(ann.text, 200), href: safeUrl(ann.href) },
    cta: { label: s(cta.label, 60), href: safeUrl(cta.href) },
  };
}

export async function getCmsSettings(): Promise<CmsSettings> {
  "use cache";
  cacheTag("cms-settings");
  cacheLife("minutes");
  return safeRead("site settings", EMPTY_SETTINGS, async () => {
    const row = await db().setting.findUnique({ where: { key: KEY } });
    return row ? cleanSettings(row.value) : EMPTY_SETTINGS;
  });
}

export async function saveCmsSettings(raw: unknown) {
  const v = cleanSettings(raw);
  await db().setting.upsert({ where: { key: KEY }, create: { key: KEY, value: v as never }, update: { value: v as never } });
  updateTag("cms-settings");
  return v;
}
