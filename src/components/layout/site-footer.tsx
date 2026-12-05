import Link from "next/link";
import { cacheLife } from "next/cache";
import { ArrowRight, ArrowUpRight, Clock, Mail, MapPin, Phone } from "lucide-react";
import { mainNav, site } from "@/lib/site";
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

const divisionCols = [
  {
    name: "Cognicsa Technologies",
    href: "/technologies",
    links: [
      { label: "Artificial Intelligence", href: "/technologies/artificial-intelligence" },
      { label: "Software Engineering", href: "/technologies/software-engineering" },
      { label: "Embedded Systems", href: "/technologies/embedded-systems" },
      { label: "Industrial Automation", href: "/technologies/industrial-automation" },
      { label: "Digital Transformation", href: "/technologies/digital-transformation" },
    ],
  },
  {
    name: "Cognicsa Academy",
    href: "/academy",
    links: [
      { label: "All Programmes", href: "/academy/programmes" },
      { label: "AI Finishing School", href: "/academy/programmes/ai-finishing-school" },
      { label: "Workshops & Training", href: "/academy/workshops" },
      { label: "Book Counselling", href: "/academy#counselling" },
    ],
  },
  {
    name: "Cognicsa Innovations",
    href: "/innovations",
    links: [
      { label: "Product Development", href: "/innovations#product-development" },
      { label: "Research & Development", href: "/innovations#research-development" },
      { label: "Intelligent Systems", href: "/innovations#intelligent-systems" },
      { label: "Partner With Us", href: "/innovations#partner" },
    ],
  },
];

export function SiteFooter() {
  const social = site.social.filter((s) => s.href);
  return (
    <footer className="relative overflow-hidden bg-navy-950 text-white">
      <div aria-hidden className="bg-grid-dark absolute inset-0 opacity-50 [mask-image:linear-gradient(to_bottom,black,transparent_70%)]" />
      <div aria-hidden className="absolute -top-48 left-1/2 h-96 w-[64rem] -translate-x-1/2 rounded-full bg-royal/20 blur-[130px]" />

      <div className="container-x relative">
        {/* brand row */}
        <div className="flex flex-col gap-8 border-b border-white/10 py-14 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-xl">
            <Logo tone="light" />
            <p className="mt-6 font-display text-2xl leading-snug font-medium tracking-tight text-white/90 sm:text-3xl">
              Engineering Intelligence. <span className="text-white/45">Building What&apos;s Next.</span>
            </p>
          </div>
          <Link
            href="/contact"
            className="group inline-flex w-fit items-center gap-3 rounded-full border border-white/20 py-2 pr-2 pl-6 font-semibold transition-colors hover:border-white hover:bg-white hover:text-navy-900"
          >
            Let&apos;s Talk
            <span className="flex size-9 items-center justify-center rounded-full bg-white text-navy-900 transition-colors group-hover:bg-navy-900 group-hover:text-white">
              <ArrowRight className="size-4" aria-hidden />
            </span>
          </Link>
        </div>

        {/* link grid */}
        <div className="grid grid-cols-2 gap-x-8 gap-y-12 py-14 md:grid-cols-3 lg:grid-cols-12">
          {divisionCols.map((d) => (
            <nav key={d.href} aria-label={d.name} className="col-span-2 sm:col-span-1 lg:col-span-3">
              <Link href={d.href} className="group inline-flex items-center gap-1.5 font-semibold text-white">
                {d.name}
                <ArrowUpRight className="size-3.5 text-white/40 transition-colors group-hover:text-sky" aria-hidden />
              </Link>
              <ul className="mt-5 space-y-3 text-[0.9375rem]">
                {d.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="text-white/60 transition-colors hover:text-white">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}

          <div className="col-span-2 grid grid-cols-2 gap-8 md:col-span-3 lg:col-span-3 lg:grid-cols-1">
            <nav aria-label="Company">
              <h2 className="font-semibold text-white">Company</h2>
              <ul className="mt-5 grid grid-cols-1 gap-3 text-[0.9375rem]">
                {mainNav
                  .filter((n) => ["/", "/about", "/contact"].includes(n.href))
                  .map((n) => (
                    <li key={n.href}>
                      <Link href={n.href} className="text-white/60 transition-colors hover:text-white">
                        {n.label}
                      </Link>
                    </li>
                  ))}
              </ul>
            </nav>
            <div>
              <h2 className="font-semibold text-white">Contact</h2>
              <ul className="mt-5 space-y-3 text-[0.9375rem] text-white/60">
                <li>
                  <a href={`mailto:${site.contact.email}`} className="inline-flex items-center gap-2.5 transition-colors hover:text-white">
                    <Mail className="size-4 text-sky" aria-hidden /> {site.contact.email}
                  </a>
                </li>
                {site.contact.phone && (
                  <li>
                    <a href={`tel:${site.contact.phone.replace(/\s/g, "")}`} className="inline-flex items-center gap-2.5 hover:text-white">
                      <Phone className="size-4 text-sky" aria-hidden /> {site.contact.phone}
                    </a>
                  </li>
                )}
                {site.contact.address && (
                  <li className="flex items-start gap-2.5">
                    <MapPin className="mt-1 size-4 shrink-0 text-sky" aria-hidden /> {site.contact.address}
                  </li>
                )}
                <li className="flex items-start gap-2.5">
                  <Clock className="mt-1 size-4 shrink-0 text-sky" aria-hidden /> {site.contact.hours}
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* bottom bar */}
        <div className="flex flex-col gap-6 border-t border-white/10 py-8 text-sm text-white/50 md:flex-row md:items-center md:justify-between">
          <p>
            © <CopyrightYear /> Cognicsa. All rights reserved.
          </p>
          {social.length > 0 && (
            <ul className="flex flex-wrap gap-x-6 gap-y-2" aria-label="Social media">
              {social.map((s) => (
                <li key={s.label}>
                  <a href={s.href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 transition-colors hover:text-white">
                    {s.label}
                    <ArrowUpRight className="size-3" aria-hidden />
                    <span className="sr-only">(opens in a new tab)</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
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
    </footer>
  );
}
