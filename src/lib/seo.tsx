import type { Metadata } from "next";
import { site } from "./site";

type PageMeta = {
  /** Short title, completed by the layout's "%s | Cognicsa" template. */
  title: string;
  description: string;
  path: string;
  /** Use `title` exactly as written, without the "| Cognicsa" suffix (it already names the brand). */
  absolute?: boolean;
};

/**
 * The site-wide card from app/opengraph-image.tsx. Pages that set `openGraph` lose the inherited
 * file-based image, so it is named here explicitly.
 */
const shareImage = { url: "/opengraph-image", width: 1200, height: 630, type: "image/png", alt: "Cognicsa — Engineering Intelligence. Building What's Next." };

/** Title, description, canonical URL and social cards for one route. Every page goes through this. */
export function pageMetadata({ title, description, path, absolute }: PageMeta): Metadata {
  const full = absolute ? title : `${title} | ${site.name}`;
  return {
    title: absolute ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title: full,
      description,
      url: path,
      siteName: site.name,
      locale: site.locale,
      type: "website",
      images: [shareImage],
    },
    twitter: { card: "summary_large_image", title: full, description, images: [shareImage] },
  };
}

export const absoluteUrl = (path: string) => new URL(path, site.url).toString();
export const ORG_ID = `${site.url}/#organization`;
export const WEBSITE_ID = `${site.url}/#website`;

export const locality = {
  "@type": "PostalAddress",
  addressLocality: site.location.city,
  addressRegion: site.location.region,
  addressCountry: site.location.country,
};

export function JsonLd({ data }: { data: Record<string, unknown> }) {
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
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      item: absoluteUrl(it.path),
    })),
  };
}

export type PageType = "WebPage" | "AboutPage" | "ContactPage" | "CollectionPage";

export function webPageLd({ path, name, description, type = "WebPage" }: { path: string; name: string; description: string; type?: PageType }) {
  return {
    "@context": "https://schema.org",
    "@type": type,
    "@id": `${absoluteUrl(path)}#webpage`,
    url: absoluteUrl(path),
    name,
    description,
    inLanguage: "en-IN",
    isPartOf: { "@id": WEBSITE_ID },
    about: { "@id": ORG_ID },
  };
}
