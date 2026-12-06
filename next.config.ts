import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  experimental: { serverActions: { allowedOrigins: ["cognicsa.com", "www.cognicsa.com", "academy.cognicsa.com"] } },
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
   * Earlier builds served the Academy under /academy (blog at /learn). These permanent redirects keep every
   * old link, OAuth redirect URI and bookmark working. /academy/programmes and /academy/workshops are
   * company-site pages and are intentionally not redirected.
   */
  async redirects() {
    return [
      { source: "/learn/:path*", destination: "/blog/:path*", permanent: true },
      { source: "/academy/learn/:path*", destination: "/blog/:path*", permanent: true },
      { source: "/academy/courses/:path*", destination: "/courses/:path*", permanent: true },
      { source: "/academy/courses", destination: "/courses", permanent: true },
      { source: "/academy/admissions", destination: "/admissions", permanent: true },
      { source: "/academy/faculty", destination: "/faculty", permanent: true },
      { source: "/academy/projects", destination: "/projects", permanent: true },
      { source: "/academy/admin/:path*", destination: "/admin/:path*", permanent: true },
      { source: "/academy/admin", destination: "/admin", permanent: true },
      { source: "/academy/api/:path*", destination: "/api/:path*", permanent: true },
    ];
  },
  async headers() {
    return [{ source: "/admin/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }, { key: "Cache-Control", value: "no-store" }] }];
  },
};

export default nextConfig;
