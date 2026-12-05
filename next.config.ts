import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  /**
   * Cognicsa Academy (the ./academy app) is served at cognicsa.com/academy.
   * Set ACADEMY_ORIGIN (e.g. https://academy-app.internal.example.com) to proxy /academy/* to it.
   * Unset (default) = this app serves its own /academy pages. See academy/README.md → "Hosting at cognicsa.com/academy".
   */
  async rewrites() {
    const origin = process.env.ACADEMY_ORIGIN?.replace(/\/$/, "");
    return origin ? { beforeFiles: [{ source: "/academy/:path*", destination: `${origin}/academy/:path*` }], afterFiles: [], fallback: [] } : [];
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
