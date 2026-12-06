import type { Metadata } from "next";
import { site } from "@/lib/site";
import { JsonLd, ORG_ID, WEBSITE_ID, locality } from "@/lib/seo";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { Logo } from "@/components/layout/logo";
import { MotionProvider } from "@/components/motion/motion-provider";
import { IntroScreen } from "@/components/layout/intro-screen";
import { Analytics } from "@/components/analytics/analytics";
import { WhatsAppFloatingButton } from "@/components/whatsapp/whatsapp-floating-button";

const defaultTitle = `${site.name} | AI, Software Engineering & Technology Solutions`;

export const metadata: Metadata = {
    title: {
    default: defaultTitle,
    template: `%s | ${site.name}`,
  },
  description: site.description,
  applicationName: site.name,
  alternates: { canonical: "/company" },
  openGraph: {
    type: "website",
    siteName: site.name,
    locale: site.locale,
    url: "/company",
    title: defaultTitle,
    description: site.description,
  },
  twitter: { card: "summary_large_image" },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
};

const organizationLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": ORG_ID,
  name: site.name,
  url: site.url,
  logo: `${site.url}/brand/cognicsa-logo.png`,
  slogan: site.tagline,
  description: site.description,
  email: site.contact.email,
  address: locality,
  areaServed: "IN",
  sameAs: site.social.map((s) => s.href).filter(Boolean),
  department: [
    { "@type": "Organization", name: "Cognicsa Technologies", url: `${site.url}/technologies` },
    { "@type": "EducationalOrganization", name: "Cognicsa Academy", url: `${site.url}/academy` },
    { "@type": "Organization", name: "Cognicsa Innovations", url: `${site.url}/innovations` },
  ],
};

const websiteLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": WEBSITE_ID,
  url: site.url,
  name: site.name,
  inLanguage: "en-IN",
  publisher: { "@id": ORG_ID },
};

export default function CompanyLayout({ children }: LayoutProps<"/">) {
  return (
    <>
        <JsonLd data={organizationLd} />
        <JsonLd data={websiteLd} />
        <IntroScreen />
        <MotionProvider>
          <SiteHeader logo={<Logo priority />} />
          <main id="main" className="flex-1">
            {children}
          </main>
          <SiteFooter />
          <WhatsAppFloatingButton />
          <Analytics />
        </MotionProvider>
    </>
  );
}
