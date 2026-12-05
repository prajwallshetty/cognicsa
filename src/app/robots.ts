import type { MetadataRoute } from "next";
import { site } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/academy/admin", "/academy/api"] },
    sitemap: [new URL("/sitemap.xml", site.url).toString(), ...(process.env.ACADEMY_ORIGIN ? [new URL("/academy/sitemap.xml", site.url).toString()] : [])],
    host: site.url,
  };
}
