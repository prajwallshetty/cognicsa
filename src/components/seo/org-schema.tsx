import { JsonLd, ORG_ID } from "@/lib/seo";
import { socialProfiles } from "@/lib/brand/profile";
import { site } from "@/lib/site";

const address = (l: { city: string; region: string | null; country: string }) => ({
  "@type": "PostalAddress",
  addressLocality: l.city,
  ...(l.region ? { addressRegion: l.region } : {}),
  addressCountry: l.country,
});

/**
 * The one Organization node for the whole site. Pages refer to it by `@id`; nothing else declares an Organization with
 * these details. Only facts confirmed by the Cognicsa team are published: no street address, registration or LocalBusiness
 * claim is made. `sameAs` lists the verified profiles (CMS → Settings → Social links overrides the defaults).
 */
export async function OrganizationSchema() {
  const profiles = await socialProfiles();
  const telephone = site.contact.phone?.replace(/[^+\d]/g, "") || undefined;
  return (
    <JsonLd
      data={{
        "@context": "https://schema.org",
        "@type": "Organization",
        "@id": ORG_ID,
        name: site.name,
        url: site.url,
        logo: { "@type": "ImageObject", "@id": `${site.url}/#logo`, url: `${site.url}/brand/cognicsa-logo.png`, contentUrl: `${site.url}/brand/cognicsa-logo.png`, caption: site.name },
        image: `${site.url}/brand/cognicsa-logo.png`,
        slogan: site.tagline,
        description: site.description,
        email: site.contact.email,
        ...(telephone && { telephone }),
        contactPoint: [
          {
            "@type": "ContactPoint",
            contactType: "customer service",
            email: site.contact.email,
            ...(telephone && { telephone }),
            areaServed: site.areaServed,
            availableLanguage: ["English"],
          },
        ],
        address: site.locations.map(address),
        areaServed: site.areaServed,
        sameAs: profiles.map((p) => p.href),
        department: [
          { "@type": "Organization", name: "Cognicsa Technologies", url: `${site.url}/technologies` },
          { "@type": "EducationalOrganization", name: "Cognicsa Academy", url: `${site.url}/academy` },
          { "@type": "Organization", name: "Cognicsa Innovations", url: `${site.url}/innovations` },
        ],
      }}
    />
  );
}
