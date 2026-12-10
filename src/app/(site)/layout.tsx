import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { Inter, Geist, Geist_Mono } from "next/font/google";
import { site } from "@/lib/site";
import { JsonLd, ORG_ID, WEBSITE_ID } from "@/lib/seo";
import { OrganizationSchema } from "@/components/seo/org-schema";
import { CmsHeader, CmsAnnouncement } from "@/components/cms/site-chrome";
import { SiteFooter } from "@/components/layout/site-footer";
import { Logo } from "@/components/layout/logo";
import { MotionProvider } from "@/components/motion/motion-provider";
import { IntroScreen } from "@/components/layout/intro-screen";
import { AnalyticsLoader } from "@/components/analytics/analytics-loader";
import { WhatsAppFloatingButton } from "@/components/whatsapp/whatsapp-floating-button";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
const geist = Geist({ variable: "--font-geist", subsets: ["latin"], display: "swap" });
const mono = Geist_Mono({ variable: "--font-mono-face", subsets: ["latin"], weight: ["400", "500"], display: "swap" });

const defaultTitle = `${site.name} | AI, Software Engineering & Technology Solutions`;

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: defaultTitle,
    template: `%s | ${site.name}`,
  },
  description: site.description,
  applicationName: site.name,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: site.name,
    locale: site.locale,
    url: "/",
    title: defaultTitle,
    description: site.description,
  },
  twitter: { card: "summary_large_image" },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
  // Set NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION to the Search Console HTML-tag token to verify ownership.
  ...(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION && { verification: { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION } }),
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  colorScheme: "light",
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

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${geist.variable} ${mono.variable} antialiased`}>
      <body className="flex min-h-dvh flex-col">
        <noscript>
          {/* Without JavaScript, show scroll-revealed content immediately. */}
          <style>{`[style*="opacity:0"]{opacity:1!important;transform:none!important}`}</style>
        </noscript>
        <Suspense fallback={null}>
          <OrganizationSchema />
        </Suspense>
        <JsonLd data={websiteLd} />
        <IntroScreen />
        <MotionProvider>
          <CmsAnnouncement />
          <CmsHeader logo={<Logo priority />} />
          <main id="main" className="flex-1">
            {children}
          </main>
          <SiteFooter />
          <Suspense fallback={null}>
            <AnalyticsLoader />
          </Suspense>
          <Suspense fallback={null}>
            <WhatsAppFloatingButton />
          </Suspense>
        </MotionProvider>
      </body>
    </html>
  );
}
