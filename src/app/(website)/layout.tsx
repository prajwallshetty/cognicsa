import { whatsappLink } from "@/lib/academy/site";
import { JsonLd, organizationLd, websiteLd } from "@/lib/academy/seo";
import { SiteHeader } from "@/components/website/layout/site-header";
import { SiteFooter } from "@/components/website/layout/site-footer";
import { Logo } from "@/components/website/layout/logo";
import { Analytics } from "@/components/website/layout/analytics";
import { ReferrerCapture } from "@/components/website/layout/referrer-capture";
import { FloatingWhatsApp } from "@/components/website/layout/whatsapp-button";
import { MotionProvider } from "@/components/motion/motion-provider";

export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="academy-site flex min-h-dvh flex-1 flex-col">
      <JsonLd data={[organizationLd(), websiteLd()]} />
      <MotionProvider>
        <SiteHeader logo={<Logo priority />} />
        <main id="main" className="flex-1">
          {children}
        </main>
        <SiteFooter />
      </MotionProvider>
      <FloatingWhatsApp href={whatsappLink("Hi Cognicsa Academy, I'd like to know more about your AI courses in Bengaluru.")} />
      <Analytics />
      <ReferrerCapture />
    </div>
  );
}
