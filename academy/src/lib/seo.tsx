import type { Metadata } from "next";
import { absoluteUrl, site } from "./site";
import { pageOverride } from "./content/live";

type MetaInput = {
  title: string;
  description: string;
  path: string;
  /** Set for pages that should not be indexed (thin or empty pages). */
  noindex?: boolean;
  type?: "website" | "article";
  publishedTime?: string;
  modifiedTime?: string;
};

/** Page metadata with a canonical URL, Open Graph and Twitter cards. `title` is used verbatim (no template suffix). */
export function pageMetadata({ title, description, path, noindex, type = "website", publishedTime, modifiedTime }: MetaInput): Metadata {
  // Keep titles within ~65 characters: drop the brand suffix when it would not fit.
  const suffixed = `${title} | ${site.name}`;
  const fullTitle = title.includes("Cognicsa") || suffixed.length > 65 ? title : suffixed;
  return {
    title: { absolute: fullTitle },
    description,
    alternates: { canonical: absoluteUrl(path) },
    robots: noindex ? { index: false, follow: true } : { index: true, follow: true },
    openGraph: {
      title: fullTitle,
      description,
      url: absoluteUrl(path),
      siteName: site.name,
      locale: site.locale,
      type,
      ...(type === "article" ? { publishedTime, modifiedTime } : {}),
    },
    twitter: { card: "summary_large_image", title: fullTitle, description },
  };
}

export function JsonLd({ data }: { data: Record<string, unknown> | Record<string, unknown>[] }) {
  return (
    <script
      type="application/ld+json"
      // Static, server-authored data only.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}

export function breadcrumbLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: absoluteUrl(it.path) })),
  };
}

export function organizationLd() {
  const c = site.contact;
  return {
    "@context": "https://schema.org",
    "@type": "EducationalOrganization",
    "@id": absoluteUrl("/#organization"),
    name: site.name,
    url: site.url,
    logo: absoluteUrl("/brand/cognicsa-logo.png"),
    description: site.description,
    parentOrganization: { "@type": "Organization", name: site.parent, url: site.parentUrl },
    areaServed: [
      { "@type": "City", name: site.city },
      { "@type": "Country", name: "India" },
    ],
    email: c.email,
    ...(c.phone ? { telephone: c.phone } : {}),
    ...(c.address
      ? {
          address: {
            "@type": "PostalAddress",
            streetAddress: c.address.street,
            addressLocality: c.address.locality,
            addressRegion: site.region,
            postalCode: c.address.postalCode,
            addressCountry: site.country,
          },
        }
      : {}),
    ...(c.geo ? { geo: { "@type": "GeoCoordinates", latitude: c.geo.lat, longitude: c.geo.lng } } : {}),
    ...(site.social.length || c.googleBusinessProfileUrl
      ? { sameAs: [...site.social.map((s) => s.href), ...(c.googleBusinessProfileUrl ? [c.googleBusinessProfileUrl] : [])] }
      : {}),
  };
}

export function websiteLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": absoluteUrl("/#website"),
    name: site.name,
    url: site.url,
    publisher: { "@id": absoluteUrl("/#organization") },
    inLanguage: "en-IN",
  };
}

/** pageMetadata + title/description overrides approved in the admin SEO Engine. */
export async function seoMetadata(input: MetaInput): Promise<Metadata> {
  const o = await pageOverride(input.path);
  return pageMetadata({ ...input, title: o?.title ?? input.title, description: o?.description ?? input.description });
}
