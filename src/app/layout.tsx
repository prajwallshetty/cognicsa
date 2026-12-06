import type { Metadata, Viewport } from "next";
import { Inter, Geist, Geist_Mono } from "next/font/google";
import { absoluteUrl, site } from "@/lib/academy/site";
import { MotionProvider } from "@/components/motion/motion-provider";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
const geist = Geist({ variable: "--font-geist", subsets: ["latin"], display: "swap" });
const mono = Geist_Mono({ variable: "--font-mono-face", subsets: ["latin"], weight: ["400", "500"], display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: `${site.name} Bengaluru — AI, Machine Learning & Software Training`, template: `%s | ${site.name}` },
  description: site.description,
  applicationName: site.name,
  alternates: { canonical: absoluteUrl("/") },
  openGraph: { type: "website", siteName: site.name, locale: site.locale, url: absoluteUrl("/") },
  twitter: { card: "summary_large_image" },
  robots: { index: true, follow: true },
  ...((process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ?? process.env.NEXT_PUBLIC_GSC_VERIFICATION) ? { verification: { google: (process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ?? process.env.NEXT_PUBLIC_GSC_VERIFICATION) as string } } : {}),
};

export const viewport: Viewport = { themeColor: "#ffffff", colorScheme: "light" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" className={`${inter.variable} ${geist.variable} ${mono.variable} antialiased`}>
      <body className="flex min-h-dvh flex-col">
        <noscript>
          <style>{`[style*="opacity:0"]{opacity:1!important;transform:none!important}`}</style>
        </noscript>
        {children}
      </body>
    </html>
  );
}
