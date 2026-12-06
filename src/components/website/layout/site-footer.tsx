import Link from "next/link";
import { cacheLife } from "next/cache";
import { ArrowUpRight, Clock, Mail, MapPin, Phone } from "lucide-react";
import { site } from "@/lib/academy/site";
import { courses } from "@/lib/academy/content/courses";
import { Logo } from "./logo";

async function CopyrightYear() {
  "use cache";
  cacheLife("days");
  return <>{new Date().getFullYear()}</>;
}

export function SiteFooter() {
  const c = site.contact;
  return (
    <footer className="relative overflow-hidden bg-navy-950 text-white">
      <div aria-hidden className="bg-grid-dark absolute inset-0 opacity-40 [mask-image:linear-gradient(to_bottom,black,transparent_70%)]" />
      <div className="container-x relative">
        <div className="grid gap-12 py-16 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <Logo tone="light" />
            <p className="mt-6 max-w-sm leading-relaxed text-white/60">
              Practical AI and software training in {site.city}, {site.region} — for learners across India. A division of{" "}
              <a href={site.parentUrl} className="text-white underline-offset-2 hover:underline">Cognicsa</a>.
            </p>
          </div>
          <nav aria-label="Courses" className="lg:col-span-3">
            <h2 className="font-semibold">Courses</h2>
            <ul className="mt-5 space-y-3 text-[0.9375rem] text-white/60">
              {courses.map((x) => (
                <li key={x.slug}><Link href={`/courses/${x.slug}`} className="hover:text-white">{x.name}</Link></li>
              ))}
            </ul>
          </nav>
          <nav aria-label="Explore" className="lg:col-span-2">
            <h2 className="font-semibold">Explore</h2>
            <ul className="mt-5 space-y-3 text-[0.9375rem] text-white/60">
              {[["Workshops", "/workshops"], ["Projects", "/projects"], ["Faculty", "/faculty"], ["Learn (blog)", "/blog"], ["About", "/about"], ["Admissions", "/admissions"], ["Contact", "/contact"]].map(([l, h]) => (
                <li key={h}><Link href={h} className="hover:text-white">{l}</Link></li>
              ))}
            </ul>
          </nav>
          <div className="lg:col-span-3">
            <h2 className="font-semibold">Contact</h2>
            <ul className="mt-5 space-y-3 text-[0.9375rem] text-white/60">
              <li><a href={`mailto:${c.email}`} className="inline-flex items-center gap-2.5 hover:text-white"><Mail className="size-4 text-sky" aria-hidden /> {c.email}</a></li>
              {c.phone && <li><a href={`tel:${c.phone.replace(/\s/g, "")}`} className="inline-flex items-center gap-2.5 hover:text-white"><Phone className="size-4 text-sky" aria-hidden /> {c.phone}</a></li>}
              {c.address && <li className="flex items-start gap-2.5"><MapPin className="mt-1 size-4 shrink-0 text-sky" aria-hidden /> {c.address.street}, {c.address.locality} {c.address.postalCode}</li>}
              {c.hours && <li className="flex items-start gap-2.5"><Clock className="mt-1 size-4 shrink-0 text-sky" aria-hidden /> {c.hours}</li>}
            </ul>
          </div>
        </div>
        <div className="flex flex-col gap-4 border-t border-white/10 py-8 text-sm text-white/50 md:flex-row md:items-center md:justify-between">
          <p>© <CopyrightYear /> Cognicsa Academy. All rights reserved.</p>
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            {site.social.map((s) => (
              <li key={s.label}><a href={s.href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-white">{s.label}<ArrowUpRight className="size-3" aria-hidden /></a></li>
            ))}
            <li><Link href="/privacy" className="hover:text-white">Privacy Policy</Link></li>
            <li><Link href="/terms" className="hover:text-white">Terms</Link></li>
            <li><Link href="/admin" prefetch={false} rel="nofollow" className="hover:text-white">Admin login</Link></li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
