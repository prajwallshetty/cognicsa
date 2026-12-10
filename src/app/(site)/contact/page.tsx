import { Suspense } from "react";
import type { Metadata } from "next";
import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { PageHero } from "@/components/sections/page-hero";
import { ContactTabs, ContactTabsFallback } from "@/components/forms/contact-tabs";
import { Reveal } from "@/components/motion/reveal";
import { divisions, site } from "@/lib/site";
import { pageMetadata } from "@/lib/seo";
import { SocialLinks } from "@/components/layout/social-links";
import { withSeoOverrides } from "@/lib/seo/page-metadata";

const metadata: Metadata = pageMetadata({
  title: "Contact",
  description:
    "Contact Cognicsa in Bengaluru, India and Warsaw, Poland about AI and software projects, Academy courses and admissions, or product and research partnerships with Cognicsa Innovations.",
  path: "/contact",
});

export default function ContactPage() {
  return (
    <>
      <PageHero
        pageType="ContactPage"
        crumbs={[{ name: "Contact", path: "/contact" }]}
        eyebrow="Contact"
        title="Let's talk."
        intro="Tell us about your project, your learning goals or a partnership idea. The right team will get back to you."
      />
      <section className="container-x py-20 lg:py-28">
        <div className="grid gap-14 lg:grid-cols-12">
          <aside className="order-last lg:order-none lg:col-span-4">
            <Reveal className="space-y-8">
              <div>
                <h2 className="font-display text-2xl font-semibold">Reach us directly</h2>
                <ul className="mt-6 space-y-4 text-ink">
                  <li>
                    <a href={`mailto:${site.contact.email}`} className="group flex items-center gap-4">
                      <span className="flex size-11 items-center justify-center rounded-full bg-royal-soft text-royal">
                        <Mail className="size-5" aria-hidden />
                      </span>
                      <span className="group-hover:text-royal">{site.contact.email}</span>
                    </a>
                  </li>
                  {site.contact.phone && (
                    <li>
                      <a href={`tel:${site.contact.phone.replace(/\s/g, "")}`} className="group flex items-center gap-4">
                        <span className="flex size-11 items-center justify-center rounded-full bg-royal-soft text-royal">
                          <Phone className="size-5" aria-hidden />
                        </span>
                        <span className="group-hover:text-royal">{site.contact.phone}</span>
                      </a>
                    </li>
                  )}
                  {site.contact.address && (
                    <li className="flex items-center gap-4">
                      <span className="flex size-11 items-center justify-center rounded-full bg-royal-soft text-royal">
                        <MapPin className="size-5" aria-hidden />
                      </span>
                      <address className="not-italic">{site.contact.address}</address>
                    </li>
                  )}
                  <li className="flex items-center gap-4">
                    <span className="flex size-11 items-center justify-center rounded-full bg-royal-soft text-royal">
                      <MapPin className="size-5" aria-hidden />
                    </span>
                    <span>Bengaluru, India · Warsaw, Poland</span>
                  </li>
                  <li className="flex items-center gap-4">
                    <span className="flex size-11 items-center justify-center rounded-full bg-royal-soft text-royal">
                      <Clock className="size-5" aria-hidden />
                    </span>
                    <span className="text-muted">{site.contact.hours}</span>
                  </li>
                </ul>
              </div>
              <div data-section="follow">
                <h2 className="font-mono text-xs tracking-[0.12em] text-subtle uppercase">Follow Cognicsa</h2>
                <SocialLinks ariaLabel="Cognicsa on social media" className="mt-3 flex flex-wrap gap-x-6 gap-y-2" linkClass="inline-flex items-center gap-1 font-medium text-royal hover:text-cobalt" />
              </div>
              <div className="rounded-[var(--radius-lg)] border border-line bg-mist p-6">
                <h2 className="font-mono text-xs tracking-[0.12em] text-subtle uppercase">Our divisions</h2>
                <ul className="mt-4 space-y-2 font-medium text-navy-900">
                  {divisions.map((d) => (
                    <li key={d.href}>{d.name}</li>
                  ))}
                </ul>
                <p className="mt-4 text-sm leading-relaxed text-muted">Choose the division that fits best. Your enquiry is labelled with it for the team that handles it.</p>
              </div>
            </Reveal>
          </aside>
          <div className="rounded-[var(--radius-xl)] border border-line bg-white p-6 shadow-soft sm:p-10 lg:col-span-8">
            <Suspense fallback={<ContactTabsFallback />}>
              <ContactTabs />
            </Suspense>
          </div>
        </div>
      </section>
    </>
  );
}

// Applies SEO titles/descriptions approved in the admin panel (/admin/seo); unchanged when there are none.
export const generateMetadata = withSeoOverrides(metadata);
