import type { Metadata } from "next";
import { Suspense } from "react";
import { Inter, Geist, Geist_Mono } from "next/font/google";
// The admin shares the website's design tokens; the public header, footer and analytics are not loaded here.
import "../(site)/globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
const geist = Geist({ variable: "--font-geist", subsets: ["latin"], display: "swap" });
const mono = Geist_Mono({ variable: "--font-mono-face", subsets: ["latin"], weight: ["400", "500"], display: "swap" });

export const metadata: Metadata = {
  title: { absolute: "Admin · Cognicsa" },
  robots: { index: false, follow: false },
};

/** Root layout for /admin: separate from the public website layout in app/(site). */
export default function AdminRootLayout({ children }: LayoutProps<"/admin">) {
  return (
    <html lang="en" className={`${inter.variable} ${geist.variable} ${mono.variable} antialiased`}>
      <body className="min-h-dvh bg-mist text-ink">
        <Suspense fallback={<div className="p-10 text-sm text-muted">Loading…</div>}>{children}</Suspense>
      </body>
    </html>
  );
}
