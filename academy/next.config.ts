import type { NextConfig } from "next";

// The Academy is mounted at cognicsa.com/academy. Set NEXT_PUBLIC_BASE_PATH="" to serve from a subdomain root.
const basePath = (process.env.NEXT_PUBLIC_BASE_PATH ?? "/academy").replace(/\/$/, "");

const nextConfig: NextConfig = {
  basePath: basePath || undefined,
  cacheComponents: true,
  partialPrefetching: true,
  experimental: { serverActions: { allowedOrigins: ["cognicsa.com", "www.cognicsa.com"] } },
  serverExternalPackages: ["pg"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [{ source: "/admin/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }, { key: "Cache-Control", value: "no-store" }] }];
  },
};

export default nextConfig;
