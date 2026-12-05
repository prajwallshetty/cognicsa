import Link from "next/link";
import { cacheLife } from "next/cache";
import { ArrowUpRight, Mail, MapPin, Phone } from "lucide-react";
import { mainNav, site, divisions } from "@/lib/site";
import { Logo } from "./logo";

async function CopyrightYear() {
  "use cache";
  cacheLife("days");
  return <>{new Date().getFullYear()}</>;
}

const legal = [
  { label: "Privacy Policy", href: "/privacy" },
  { label: "Terms & Conditions", href: "/terms" },
];

export function SiteFooter() {
  const social = site.social.filter((s) => s.href);
  return (
    <footer className="relative overflow-hidden bg-navy-950 text-white">
      <div aria-hidden className="bg-grid-dark mask-fade-b absolute inset-0 opacity-60" />
      <div aria-hidden className="absolute -top-40 left-1/2 h-80 w-[60rem] -translate-x-1/2 rounded-full bg-royal/20 blur-[120px]" />

      <div className="container-x relative pt-20 pb-10">
        <div className="grid grid-cols-2 gap-x-8 gap-y-14 lg:grid-cols-12">
          <div className="col-span-2 lg:col-span-4">
            <Logo tone="light" />
            <p className="mt-6 max-w-sm leading-relaxed text-white/60">
              A technology and engineering company building intelligent software, connected systems, practical education and new technology
              products.
            </p>
            <ul className="mt-8 space-y-3 text-sm text-white/70">
              <li>
                <a href={`mailto:${site.contact.email}`} className="inline-flex items-center gap-3 transition-colors hover:text-white">
                  <Mail className="size-4 text-sky" aria-hidden /> {site.contact.email}
                </a>
              </li>
              {site.contact.phone && (
                <li>
                  <a href={`tel:${site.contact.phone.replace(/\s/g, "")}`} className="inline-flex items-center gap-3 hover:text-white">
                    <Phone className="size-4 text-sky" aria-hidden /> {site.contact.phone}
                  </a>
                </li>
              )}
              {site.contact.address && (
                <li className="inline-flex items-start gap-3">
                  <MapPin className="mt-0.5 size-4 text-sky" aria-hidden /> {site.contact.address}
                </li>
              )}
            </ul>
          </div>

          <nav aria-label="Divisions" className="col-span-2 sm:col-span-1 lg:col-span-3 lg:col-start-6">
            <h2 className="eyebrow text-white/40">Divisions</h2>
            <ul className="mt-6 space-y-3">
              {divisions.map((d) => (
                <li key={d.href}>
                  <Link href={d.href} className="group inline-flex items-center gap-1.5 text-white/80 transition-colors hover:text-white">
                    {d.name}
                    <ArrowUpRight className="size-3.5 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Footer" className="lg:col-span-2">
            <h2 className="eyebrow text-white/40">Company</h2>
            <ul className="mt-6 space-y-3">
              {mainNav.map((n) => (
                <li key={n.href}>
                  <Link href={n.href} className="text-white/80 transition-colors hover:text-white">
                    {n.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {social.length > 0 && (
            <div className="lg:col-span-2">
              <h2 className="eyebrow text-white/40">Follow</h2>
              <ul className="mt-6 space-y-3">
                {social.map((s) => (
                  <li key={s.label}>
                    <a href={s.href} target="_blank" rel="noopener noreferrer" className="group inline-flex items-center gap-1.5 text-white/80 hover:text-white">
                      {s.label}
                      <ArrowUpRight className="size-3.5 opacity-50 transition-opacity group-hover:opacity-100" aria-hidden />
                      <span className="sr-only">(opens in a new tab)</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="mt-20 border-t border-white/10 pt-10">
          <p className="font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl lg:text-4xl">
            <span className="text-white">COGNICSA</span>
            <span className="text-white/30"> — </span>
            <span className="text-white/60">Engineering Intelligence. Building What&apos;s Next.</span>
          </p>
          <div className="mt-10 flex flex-col gap-4 text-sm text-white/50 sm:flex-row sm:items-center sm:justify-between">
            <p>
              © <CopyrightYear /> Cognicsa. All rights reserved.
            </p>
            <ul className="flex gap-6">
              {legal.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="transition-colors hover:text-white">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </footer>
  );
}
