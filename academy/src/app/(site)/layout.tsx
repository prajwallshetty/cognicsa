import { whatsappLink } from "@/lib/site";
import { JsonLd, organizationLd, websiteLd } from "@/lib/seo";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { Logo } from "@/components/layout/logo";
import { Analytics } from "@/components/layout/analytics";
import { ReferrerCapture } from "@/components/layout/referrer-capture";
import { FloatingWhatsApp } from "@/components/layout/whatsapp-button";
import { MotionProvider } from "@/components/motion/motion-provider";

export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <>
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
    </>
  );
}
