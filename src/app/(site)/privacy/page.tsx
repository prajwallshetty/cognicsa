import type { Metadata } from "next";
import { PageHero } from "@/components/sections/page-hero";
import { pageMetadata } from "@/lib/seo";
import { site } from "@/lib/site";
import { withSeoOverrides } from "@/lib/seo/page-metadata";

const metadata: Metadata = pageMetadata({ title: "Privacy Policy", description: "How Cognicsa collects, uses and protects personal information.", path: "/privacy" });

export default function PrivacyPage() {
  return (
    <>
      <PageHero crumbs={[{ name: "Privacy Policy", path: "/privacy" }]} eyebrow="Legal" title="Privacy Policy" intro="How we collect, use and protect the information you share with us." />
      <article className="container-x prose-legal max-w-3xl py-20">
        <p className="rounded-[var(--radius-md)] border border-line bg-mist p-4 text-sm">
          Template notice: this policy is a starting draft and must be reviewed by Cognicsa&apos;s legal advisers before publication.
        </p>
        <h2>Information we collect</h2>
        <p>When you submit an enquiry, we collect the details you provide, such as your name, email address, phone number, organisation, educational background and message.</p>
        <h2>How we use it</h2>
        <ul>
          <li>To respond to your enquiry and provide the information or services you request.</li>
          <li>To arrange counselling sessions, workshops or programme admissions.</li>
          <li>To discuss potential projects or partnerships.</li>
        </ul>
        <p>We do not sell your personal information.</p>
        <h2>Sharing</h2>
        <p>We share information only with service providers who help us operate this website and respond to enquiries (for example, email delivery), under appropriate confidentiality obligations, or where required by law.</p>
        <h2>Retention</h2>
        <p>We keep enquiry information only as long as needed to respond and for reasonable record-keeping, after which it is deleted.</p>
        <h2>Your rights</h2>
        <p>You may ask to access, correct or delete your personal information by contacting us at <a className="text-royal underline" href={`mailto:${site.contact.email}`}>{site.contact.email}</a>.</p>
        <h2>Cookies</h2>
        <p>This website does not use advertising or tracking cookies. If analytics are added, this policy will be updated.</p>
      </article>
    </>
  );
}

// Applies SEO titles/descriptions approved in the admin panel (/admin/seo); unchanged when there are none.
export const generateMetadata = withSeoOverrides(metadata);
