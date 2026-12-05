import type { MetadataRoute } from "next";
import { absoluteUrl, basePath, site } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  // Preview deployments must not be indexed; only the canonical host is.
  const canonical = site.url === "https://cognicsa.com";
  return {
    rules: canonical ? { userAgent: "*", allow: "/", disallow: `${basePath}/admin` } : { userAgent: "*", disallow: "/" },
    sitemap: absoluteUrl("/sitemap.xml"),
    host: site.url,
  };
}
