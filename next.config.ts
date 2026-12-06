import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    serverActions: { allowedOrigins: ["cognicsa.com", "www.cognicsa.com"] },
    // The website and the admin panel have separate root layouts; app/global-not-found.tsx renders unmatched URLs.
    globalNotFound: true,
  },
  // Prisma talks to Postgres through node-postgres; keep it out of the server bundle.
  serverExternalPackages: ["pg"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  /**
   * The admin panel and its API were briefly mounted under /academy in earlier builds. These redirects keep any
   * saved bookmarks, cron jobs or Google OAuth redirect URIs working. They do not touch the website's own
   * /academy, /academy/programmes or /academy/workshops pages.
   */
  async redirects() {
    return [
      { source: "/academy/admin", destination: "/admin", permanent: true },
      { source: "/academy/admin/:path*", destination: "/admin/:path*", permanent: true },
      { source: "/academy/api/:path*", destination: "/api/:path*", permanent: true },
      { source: "/admin/seo/automation", destination: "/admin/seo/automations", permanent: true },
    ];
  },
  async headers() {
    return [{ source: "/admin/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }, { key: "Cache-Control", value: "no-store" }] }];
  },
};

export default nextConfig;
