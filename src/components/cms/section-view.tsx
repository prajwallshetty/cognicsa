import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { PageHero } from "@/components/sections/page-hero";
import { CtaBand } from "@/components/sections/cta-band";
import { Faq } from "@/components/sections/faq";
import { SectionHeading } from "@/components/sections/section-heading";
import { sanitizeHtml } from "@/lib/cms/sanitize";
import { safeUrl, type Section } from "@/lib/cms/sections";
import { publicEntries, publicEntry } from "@/lib/cms/entries";
import { publicForm } from "@/lib/cms/forms";
import { getCmsSettings } from "@/lib/cms/settings";
import { CmsFormView } from "./cms-form-view";

type D = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const str = (v: unknown) => String(v ?? "");
const list = (v: unknown): D[] => (Array.isArray(v) ? (v as D[]) : []);

/** Responsive <img>: /media/ files expose 480/960/1600 px variants (the media route falls back to the original if one is missing). */
export function CmsImg({ src, alt = "", className, sizes = "(min-width: 1024px) 50vw, 100vw", priority }: { src: string; alt?: string; className?: string; sizes?: string; priority?: boolean }) {
  if (!src) return null;
  const local = src.startsWith("/media/") && !/\.(svg|gif)$/i.test(src);
  /* eslint-disable-next-line @next/next/no-img-element */
  return <img src={src} alt={alt} loading={priority ? "eager" : "lazy"} decoding="async" className={className} {...(local ? { srcSet: [480, 960, 1600].map((w) => `${src}?w=${w} ${w}w`).join(", "), sizes } : {})} />;
}

function Prose({ html, className }: { html: string; className?: string }) {
  return <div className={cn("space-y-4 text-[1.0625rem] leading-relaxed text-ink/80 [&_a]:text-royal [&_a]:underline [&_blockquote]:border-l-4 [&_blockquote]:border-line-strong [&_blockquote]:pl-4 [&_h2]:mt-8 [&_h2]:font-display [&_h2]:text-2xl [&_h2]:font-semibold [&_h3]:mt-6 [&_h3]:font-display [&_h3]:text-xl [&_h3]:font-semibold [&_img]:rounded-[var(--radius-md)] [&_ol]:list-decimal [&_ol]:pl-6 [&_table]:w-full [&_td]:border [&_td]:border-line [&_td]:p-2 [&_th]:border [&_th]:border-line [&_th]:bg-mist [&_th]:p-2 [&_ul]:list-disc [&_ul]:pl-6", className)} dangerouslySetInnerHTML={{ __html: sanitizeHtml(html) }} />;
}

const Btn = ({ label, href, variant = "brand" as const }: { label?: string; href?: string; variant?: "brand" | "secondary" | "light" | "outlineLight" }) => { const h = safeUrl(href); return label && h ? <Button asChild variant={variant} size="lg"><Link href={h}>{label}<ArrowRight className="transition-transform group-hover/btn:translate-x-0.5" /></Link></Button> : null; };

function embedUrl(src: string): { kind: "iframe" | "file"; url: string } | null {
  const yt = src.match(/^https:\/\/(?:www\.)?(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{11})/);
  if (yt) return { kind: "iframe", url: `https://www.youtube-nocookie.com/embed/${yt[1]}` };
  const vm = src.match(/^https:\/\/(?:www\.)?vimeo\.com\/(\d+)/);
  if (vm) return { kind: "iframe", url: `https://player.vimeo.com/video/${vm[1]}` };
  return /^(\/media\/|https:\/\/)/.test(src) ? { kind: "file", url: src } : null;
}

const Heading = ({ d, align }: { d: D; align?: "left" | "center" }) => (str(d.heading) ? <SectionHeading title={str(d.heading)} description={str(d.intro) || undefined} align={align} /> : null);

async function Body({ s, ctx }: { s: Section; ctx: { path: string; title: string; claimHero: () => boolean } }) {
  const d = s.data as D;
  switch (s.type) {
    case "hero": {
      const actions = <>{<Btn label={str(d.ctaLabel)} href={str(d.ctaHref)} />}{<Btn label={str(d.secondaryLabel)} href={str(d.secondaryHref)} variant="secondary" />}</>;
      const visual = d.image ? <CmsImg src={str(d.image)} alt={str(d.imageAlt)} className="w-full rounded-[var(--radius-lg)] object-cover" priority /> : undefined;
      if (ctx.claimHero()) { return <PageHero crumbs={[{ name: ctx.title, path: ctx.path }]} eyebrow={str(d.eyebrow) || "Cognicsa"} title={str(d.heading)} intro={str(d.text)} actions={actions} visual={visual} />; }
      return <div className="container-x py-16"><p className="eyebrow">{str(d.eyebrow)}</p><h2 className="mt-2 max-w-3xl font-display text-4xl font-semibold tracking-tight">{str(d.heading)}</h2><p className="mt-4 max-w-2xl text-lg text-ink/70">{str(d.text)}</p><div className="mt-6 flex flex-wrap gap-3">{actions}</div></div>;
    }
    case "text": return <div className="container-x max-w-3xl py-12"><Heading d={d} />{str(d.body) && <Prose html={str(d.body)} className="mt-6" />}</div>;
    case "image": return <figure className="container-x py-10"><CmsImg src={str(d.image)} alt={str(d.alt)} className="mx-auto w-full max-w-5xl rounded-[var(--radius-lg)]" sizes="100vw" />{str(d.caption) && <figcaption className="mt-3 text-center text-sm text-muted">{str(d.caption)}</figcaption>}</figure>;
    case "split": return (
      <div className={cn("container-x grid items-center gap-10 py-16 lg:grid-cols-2", s.layout?.reverse && "lg:[&>*:first-child]:order-2")}>
        <div><Heading d={d} />{str(d.body) && <Prose html={str(d.body)} className="mt-4" />}<div className="mt-6"><Btn label={str(d.ctaLabel)} href={str(d.ctaHref)} /></div></div>
        <CmsImg src={str(d.image)} alt={str(d.alt)} className="w-full rounded-[var(--radius-lg)] object-cover" />
      </div>);
    case "video": { const e = embedUrl(str(d.src)); return <div className="container-x max-w-4xl py-12"><Heading d={d} />{e && <div className="mt-6 aspect-video overflow-hidden rounded-[var(--radius-lg)] bg-black">{e.kind === "iframe" ? <iframe src={e.url} title={str(d.heading) || "Video"} loading="lazy" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" className="size-full" /> : <video src={e.url} poster={str(d.poster) || undefined} controls preload="metadata" className="size-full" />}</div>}{str(d.caption) && <p className="mt-3 text-sm text-muted">{str(d.caption)}</p>}</div>; }
    case "services": {
      const items = d.source === "entries" ? (await publicEntries("service", { limit: Number(d.limit) || 12 })).map((e) => ({ title: e.title, text: str(e.data.summary), href: "" })) : list(d.items);
      return <Cards d={d} items={items} />;
    }
    case "features": return <Cards d={d} items={list(d.items)} />;
    case "stats": return <div className="container-x py-14"><Heading d={d} /><dl className="mt-8 grid grid-cols-2 gap-6 lg:grid-cols-4">{list(d.items).map((i, n) => <div key={n} className="rounded-[var(--radius-md)] border border-line p-5"><dd className="font-display text-4xl font-semibold text-royal">{str(i.value)}</dd><dt className="mt-1 text-sm text-ink/70">{str(i.label)}</dt></div>)}</dl></div>;
    case "testimonials": {
      const items = d.source === "entries" ? (await publicEntries("testimonial", { limit: Number(d.limit) || 6 })).map((e) => ({ quote: str(e.data.quote), name: e.title, role: [e.data.role, e.data.organisation].filter(Boolean).join(", ") })) : list(d.items);
      return items.length ? <div className="container-x py-14"><Heading d={d} /><div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">{items.map((t, n) => <blockquote key={n} className="rounded-[var(--radius-md)] border border-line bg-white p-6"><p className="text-ink/80">“{str(t.quote)}”</p><footer className="mt-4 text-sm"><strong>{str(t.name)}</strong>{str(t.role) && <span className="text-muted"> · {str(t.role)}</span>}</footer></blockquote>)}</div></div> : null;
    }
    case "team": {
      const items = d.source === "entries" ? (await publicEntries("team", { limit: Number(d.limit) || 12 })).map((e) => ({ name: e.title, role: str(e.data.role), bio: str(e.data.bio), image: str(e.data.image) })) : list(d.items);
      return items.length ? <div className="container-x py-14"><Heading d={d} /><div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">{items.map((m, n) => <div key={n}>{m.image && <CmsImg src={str(m.image)} alt={str(m.name)} className="aspect-square w-full rounded-[var(--radius-md)] object-cover" sizes="(min-width: 1024px) 25vw, 50vw" />}<p className="mt-3 font-medium">{str(m.name)}</p><p className="text-sm text-royal">{str(m.role)}</p>{str(m.bio) && <p className="mt-1 text-sm text-ink/70">{str(m.bio)}</p>}</div>)}</div></div> : null;
    }
    case "logos": return <div className="container-x py-12"><Heading d={d} /><ul className="mt-6 flex flex-wrap items-center gap-8">{list(d.items).map((l, n) => <li key={n}>{(() => { const im = <CmsImg src={str(l.image)} alt={str(l.name)} className="h-10 w-auto object-contain opacity-80" sizes="160px" />; const h = safeUrl(l.href); return h ? <a href={h} rel="noopener noreferrer" target="_blank">{im}</a> : im; })()}</li>)}</ul></div>;
    case "cta": return <CtaBand title={str(d.heading)} text={str(d.text)} primary={{ label: str(d.ctaLabel) || "Contact us", href: safeUrl(d.ctaHref) || "/contact" }} />;
    case "faq": {
      const items = d.source === "entries" ? (await publicEntries("faq", { limit: Number(d.limit) || 12 })).map((e) => ({ q: e.title, a: str(e.data.answer) })) : list(d.items).map((i) => ({ q: str(i.q), a: str(i.a) }));
      return items.length ? <Faq items={items} title={str(d.heading) || undefined} /> : null;
    }
    case "pricing": return <div className="container-x py-14"><Heading d={d} /><div className="mt-8 grid gap-5 md:grid-cols-3">{list(d.items).map((p, n) => <div key={n} className="flex flex-col rounded-[var(--radius-md)] border border-line p-6"><h3 className="font-display text-xl font-semibold">{str(p.name)}</h3><p className="mt-2 text-3xl font-semibold text-royal">{str(p.price)}<span className="text-sm font-normal text-muted"> {str(p.period)}</span></p><ul className="mt-4 flex-1 list-disc space-y-1 pl-5 text-sm text-ink/80">{str(p.features).split("\n").filter(Boolean).map((f, i) => <li key={i}>{f}</li>)}</ul><div className="mt-5"><Btn label={str(p.ctaLabel)} href={str(p.ctaHref)} variant="secondary" /></div></div>)}</div></div>;
    case "contact": {
      const [form, st] = await Promise.all([d.formSlug ? publicForm(str(d.formSlug)) : null, getCmsSettings()]);
      return (
        <div className="container-x grid gap-10 py-16 lg:grid-cols-2" id="contact">
          <div><Heading d={d} />{str(d.text) && <p className="mt-4 text-lg text-ink/70">{str(d.text)}</p>}
            {d.showDetails !== "no" && <ul className="mt-6 space-y-2 text-ink/80">{st.contactEmail && <li><a className="text-royal underline" href={`mailto:${st.contactEmail}`}>{st.contactEmail}</a></li>}{st.phone && <li><a href={`tel:${st.phone.replace(/[^+\d]/g, "")}`}>{st.phone}</a></li>}{st.address && <li>{st.address}</li>}{st.hours && <li>{st.hours}</li>}</ul>}</div>
          {form && <CmsFormView slug={form.slug} name={form.name} fields={form.fields} consentText={form.consentText} successMessage={form.successMessage} sourcePage={ctx.path} />}
        </div>);
    }
    case "courses": {
      const rows = await publicEntries("course", { limit: Number(d.limit) || 12, category: str(d.category) || undefined });
      return rows.length ? <div className="container-x py-14"><Heading d={d} /><div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">{rows.map((c) => <article key={c.id} className="rounded-[var(--radius-md)] border border-line p-6"><p className="eyebrow">{str(c.data.category)}</p><h3 className="mt-2 font-display text-xl font-semibold">{c.title}</h3><p className="mt-2 text-sm text-ink/70">{str(c.data.summary)}</p><p className="mt-3 text-sm text-muted">{[c.data.duration, c.data.mode].filter(Boolean).join(" · ")}</p>{str(c.data.fee) && c.data.feeApproved === "yes" && <p className="mt-1 text-sm font-medium">{str(c.data.fee)}</p>}<div className="mt-4"><Btn label={str(c.data.ctaLabel)} href={str(c.data.ctaHref)} variant="secondary" /></div></article>)}</div></div> : null;
    }
    case "internship": return <div className="container-x max-w-4xl py-14"><Heading d={d} /><dl className="mt-6 divide-y divide-line rounded-[var(--radius-md)] border border-line">{list(d.items).map((i, n) => <div key={n} className="grid gap-1 p-4 sm:grid-cols-3"><dt className="font-medium">{str(i.label)}</dt><dd className="text-ink/80 sm:col-span-2">{str(i.value)}</dd></div>)}</dl><div className="mt-6"><Btn label={str(d.ctaLabel)} href={str(d.ctaHref)} /></div></div>;
    case "html": return <div className="container-x max-w-3xl py-10"><Prose html={str(d.html)} /></div>;
    case "spacer": return <div className={cn("container-x", d.size === "large" ? "py-12" : d.size === "small" ? "py-3" : "py-6")}>{d.line === "yes" && <hr className="border-line" />}</div>;
    case "reusable": {
      const e = await publicEntry(str(d.entryId));
      const inner = ((e?.data.sections ?? []) as Section[]).filter((x) => x.type !== "reusable" && !x.hidden);
      return <>{inner.map((x) => <Wrapped key={x.id} s={x} ctx={ctx} />)}</>;
    }
    default: return null;
  }
}

function Cards({ d, items }: { d: D; items: D[] }) {
  return items.length ? <div className="container-x py-14"><Heading d={d} /><div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">{items.map((i, n) => { const h = safeUrl(i.href); const body = <><h3 className="font-display text-xl font-semibold">{str(i.title)}</h3><p className="mt-2 text-sm leading-relaxed text-ink/70">{str(i.text)}</p></>; return h ? <Link key={n} href={h} className="rounded-[var(--radius-md)] border border-line p-6 transition-colors hover:border-royal">{body}</Link> : <div key={n} className="rounded-[var(--radius-md)] border border-line p-6">{body}</div>; })}</div></div> : null;
}

const bgCls = { white: "", soft: "bg-mist", dark: "bg-navy-950 text-white" } as const;

async function Wrapped({ s, ctx }: { s: Section; ctx: { path: string; title: string; claimHero: () => boolean } }) {
  const l = s.layout ?? {};
  return (
    <section data-cms-section={s.type} className={cn(l.bg && bgCls[l.bg], l.align === "center" && "text-center", l.mobile === "hide" && "max-md:hidden", l.desktop === "hide" && "md:hidden", l.width === "narrow" && "[&>.container-x]:max-w-3xl", l.width === "wide" && "[&>.container-x]:max-w-[90rem]")}>
      <Body s={s} ctx={ctx} />
    </section>
  );
}

/** Renders a page's sections with the site's own components, so CMS pages share the Cognicsa look. Hidden sections are skipped. */
export async function SectionsView({ sections, path, title }: { sections: Section[]; path: string; title: string }) {
  const hero = { taken: false };
  const ctx = { path, title, claimHero: () => { const free = !hero.taken; hero.taken = true; return free; } };
  return <>{sections.filter((s) => !s.hidden).map((s) => <Wrapped key={s.id} s={s} ctx={ctx} />)}</>;
}
