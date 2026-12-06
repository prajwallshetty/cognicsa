import { seoMetadata } from "@/lib/academy/seo";
import { PageHero } from "@/components/website/sections/page-hero";

export async function generateMetadata() {
  return seoMetadata({
  title: "Privacy Policy",
  description: "Privacy Policy for the Cognicsa Academy website: how we handle enquiries, analytics consent and course information.",
  path: "/privacy",
});
}

export default function Page() {
  return (
    <>
      <PageHero crumbs={[{ name: "Privacy Policy", path: "/privacy" }]} title="Privacy Policy" lead="Draft for legal review before launch." />
      <section className="container-x py-14">
        <div className="prose-legal max-w-3xl">
          <h2>What we collect</h2>
          <p>When you submit an enquiry we collect the details you enter: name, phone, email, college, qualification, graduation year, course interest and batch preference. We collect analytics data only if you accept analytics cookies.</p>
          <h2>How we use it</h2>
          <p>To respond to your enquiry by phone, WhatsApp or email, to plan batches and to improve the website. We do not sell personal data.</p>
          <h2>Analytics and cookies</h2>
          <p>Google Analytics, Google Tag Manager and Meta Pixel, if enabled, load only after you accept. You can decline, and you can clear your choice by clearing site data in your browser.</p>
          <h2>Retention and your rights</h2>
          <p>Ask us to access, correct or delete your data by emailing the address on the contact page.</p>
          <h2>Contact</h2>
          <p>Questions about this policy: see the contact page.</p>
        </div>
      </section>
    </>
  );
}
