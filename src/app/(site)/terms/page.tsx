import type { Metadata } from "next";
import { PageHero } from "@/components/sections/page-hero";
import { pageMetadata } from "@/lib/seo";
import { site } from "@/lib/site";
import { withSeoOverrides } from "@/lib/seo/page-metadata";

const metadata: Metadata = pageMetadata({ title: "Terms & Conditions", description: "Terms governing the use of the Cognicsa website.", path: "/terms" });

export default function TermsPage() {
  return (
    <>
      <PageHero crumbs={[{ name: "Terms & Conditions", path: "/terms" }]} eyebrow="Legal" title="Terms & Conditions" intro="The terms that apply when you use this website." />
      <article className="container-x prose-legal max-w-3xl py-20">
        <p className="rounded-[var(--radius-md)] border border-line bg-mist p-4 text-sm">
          Template notice: these terms are a starting draft and must be reviewed by Cognicsa&apos;s legal advisers before publication.
        </p>
        <h2>Use of this website</h2>
        <p>This website provides general information about Cognicsa and its divisions. You may use it for lawful purposes only.</p>
        <h2>Information on this site</h2>
        <p>We aim to keep information accurate and current, but it is provided for general guidance. Programme details, durations and availability may change and are confirmed during counselling or in a written agreement.</p>
        <h2>Intellectual property</h2>
        <p>The Cognicsa name, logo and website content are the property of Cognicsa unless otherwise stated and may not be reused without permission.</p>
        <h2>Services and programmes</h2>
        <p>Technology services and Academy programmes are governed by separate written agreements, which take precedence over these terms.</p>
        <h2>Limitation of liability</h2>
        <p>To the extent permitted by law, Cognicsa is not liable for losses arising from the use of this website.</p>
        <h2>Contact</h2>
        <p>Questions about these terms can be sent to <a className="text-royal underline" href={`mailto:${site.contact.email}`}>{site.contact.email}</a>.</p>
      </article>
    </>
  );
}

// Applies SEO titles/descriptions approved in the admin panel (/admin/seo); unchanged when there are none.
export const generateMetadata = withSeoOverrides(metadata);
