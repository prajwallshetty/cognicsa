"use client";

import { useState, useTransition } from "react";
import { site } from "@/lib/site";
import { useRouter } from "next/navigation";
import { ImageField } from "@/components/cms/fields-editor";
import { fieldCls, labelCls } from "@/components/admin/ui";
import type { CmsSettings } from "@/lib/cms/settings";
import { saveSettingsAction } from "../actions";

type Group = "all" | "footer";
export function SettingsEditor({ initial, group, canEdit }: { initial: CmsSettings; group: Group; canEdit: boolean }) {
  const router = useRouter(), [pending, start] = useTransition();
  const [s, setS] = useState(initial);
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const t = (k: keyof CmsSettings, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => <div><label className={labelCls} htmlFor={`s-${k}`}>{label}</label><input id={`s-${k}`} value={String(s[k] as string)} onChange={(e) => setS({ ...s, [k]: e.target.value })} className={fieldCls} {...props} /></div>;
  const soc = (k: keyof CmsSettings["social"], label: string) => <div><label className={labelCls} htmlFor={`s-${k}`}>{label}</label><input id={`s-${k}`} value={s.social[k]} placeholder={(site.social.find((x) => x.label.toLowerCase() === k)?.href) ?? "https://…"} onChange={(e) => setS({ ...s, social: { ...s.social, [k]: e.target.value } })} className={fieldCls} /></div>;
  const save = () => start(async () => { const r = await saveSettingsAction(s); setMsg(r); if (r?.ok) router.refresh(); });
  return (
    <div className="max-w-3xl space-y-5">
      {msg?.error && <p role="alert" className="rounded-[10px] bg-red-50 p-3 text-sm text-danger">{msg.error}</p>}
      {msg?.ok && <p role="status" className="rounded-[10px] bg-green-50 p-3 text-sm text-green-800">{msg.ok}</p>}
      <fieldset disabled={!canEdit} className="space-y-5">
        {group === "all" && <>
          <section className="space-y-3 rounded-[10px] border border-line bg-white p-4"><h2 className="font-medium">Brand</h2>
            <div className="grid gap-3 sm:grid-cols-2">{t("name", "Site name", { maxLength: 80 })}<ImageField id="s-logo" label="Logo" value={s.logo} onChange={(v) => setS({ ...s, logo: v })} /><ImageField id="s-fav" label="Favicon" value={s.favicon} onChange={(v) => setS({ ...s, favicon: v })} /><ImageField id="s-img" label="Default social image" value={s.defaultImage} onChange={(v) => setS({ ...s, defaultImage: v })} /></div>
            <p className="text-xs text-muted">Brand values left empty keep the website’s built-in ones. Credentials, environment variables and the SEO configuration are not editable here.</p></section>
          <section className="space-y-3 rounded-[10px] border border-line bg-white p-4"><h2 className="font-medium">Contact and office</h2>
            <div className="grid gap-3 sm:grid-cols-2">{t("contactEmail", "Contact email", { type: "email" })}{t("phone", "Phone")}{t("whatsapp", "WhatsApp number")}{t("hours", "Office hours")}<div className="sm:col-span-2"><label className={labelCls} htmlFor="s-addr">Office address</label><textarea id="s-addr" rows={2} maxLength={400} value={s.address} onChange={(e) => setS({ ...s, address: e.target.value })} className={`${fieldCls} h-auto py-2`} /></div></div></section>
          <section className="space-y-3 rounded-[10px] border border-line bg-white p-4"><h2 className="font-medium">Announcement bar</h2>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={s.announcement.enabled} onChange={(e) => setS({ ...s, announcement: { ...s.announcement, enabled: e.target.checked } })} />Show on every page</label>
            <div className="grid gap-3 sm:grid-cols-2"><div><label className={labelCls} htmlFor="a-t">Text</label><input id="a-t" maxLength={200} value={s.announcement.text} onChange={(e) => setS({ ...s, announcement: { ...s.announcement, text: e.target.value } })} className={fieldCls} /></div><div><label className={labelCls} htmlFor="a-h">Link (optional)</label><input id="a-h" value={s.announcement.href} onChange={(e) => setS({ ...s, announcement: { ...s.announcement, href: e.target.value } })} className={fieldCls} /></div></div></section>
          <section className="space-y-3 rounded-[10px] border border-line bg-white p-4"><h2 className="font-medium">Header call to action</h2><div className="grid gap-3 sm:grid-cols-2"><div><label className={labelCls} htmlFor="c-l">Button label</label><input id="c-l" maxLength={60} value={s.cta.label} onChange={(e) => setS({ ...s, cta: { ...s.cta, label: e.target.value } })} className={fieldCls} /></div><div><label className={labelCls} htmlFor="c-h">Link</label><input id="c-h" value={s.cta.href} onChange={(e) => setS({ ...s, cta: { ...s.cta, href: e.target.value } })} className={fieldCls} /></div></div></section>
        </>}
        <section className="space-y-3 rounded-[10px] border border-line bg-white p-4"><h2 className="font-medium">Footer</h2>
          <div className="grid gap-3 sm:grid-cols-2"><div className="sm:col-span-2"><label className={labelCls} htmlFor="f-t">Footer text</label><textarea id="f-t" rows={2} maxLength={400} value={s.footerText} onChange={(e) => setS({ ...s, footerText: e.target.value })} className={`${fieldCls} h-auto py-2`} /></div>{t("copyright", "Copyright line", { maxLength: 160 })}</div>
          <h3 className="pt-2 text-sm font-medium">Social links</h3><p className="text-xs text-muted">Leave a field empty to use the official profile shown as its placeholder. These links feed the footer, the Contact and About pages and the Organization structured data (sameAs).</p><div className="grid gap-3 sm:grid-cols-2">{soc("linkedin", "LinkedIn")}{soc("x", "X")}{soc("facebook", "Facebook")}{soc("instagram", "Instagram")}{soc("youtube", "YouTube")}</div>
          <p className="text-xs text-muted">Footer link columns are managed in Navigation (a Footer menu).</p></section>
      </fieldset>
      {canEdit ? <button disabled={pending} onClick={save} className="rounded-full bg-navy-900 px-5 py-2 text-sm text-white disabled:opacity-50">{pending ? "Saving…" : "Save"}</button> : <p className="text-sm text-muted">Only a Super Admin can change site settings.</p>}
    </div>
  );
}
