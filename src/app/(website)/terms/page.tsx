import { seoMetadata } from "@/lib/academy/seo";
import { PageHero } from "@/components/website/sections/page-hero";

export async function generateMetadata() {
  return seoMetadata({
  title: "Terms of Use",
  description: "Terms of Use for the Cognicsa Academy website: how we handle enquiries, analytics consent and course information.",
  path: "/terms",
});
}

export default function Page() {
  return (
    <>
      <PageHero crumbs={[{ name: "Terms of Use", path: "/terms" }]} title="Terms of Use" lead="Draft for legal review before launch." />
      <section className="container-x py-14">
        <div className="prose-legal max-w-3xl">
          <h2>Information</h2>
          <p>Course content, durations and eligibility are provided for guidance and may change. Fees and batch dates are confirmed in writing during counselling.</p>
          <h2>No guarantee of outcomes</h2>
          <p>Cognicsa Academy does not guarantee placement, employment or salary outcomes.</p>
          <h2>Intellectual property</h2>
          <p>Content on this website belongs to Cognicsa Academy and may not be reproduced without permission.</p>
          <h2>Changes</h2>
          <p>We may update these terms; the latest version is always on this page.</p>
        </div>
      </section>
    </>
  );
}
