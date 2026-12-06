import type { NextConfig } from "next";

// The Academy is mounted at cognicsa.com/academy. Set NEXT_PUBLIC_BASE_PATH="" to serve from a subdomain root.
const basePath = (process.env.NEXT_PUBLIC_BASE_PATH ?? "/academy").replace(/\/$/, "");

const nextConfig: NextConfig = {
  basePath: basePath || undefined,
  cacheComponents: true,
  partialPrefetching: true,
  experimental: { serverActions: { allowedOrigins: ["cognicsa.com", "www.cognicsa.com", "academy.cognicsa.com"] } },
  serverExternalPackages: ["pg"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // The app is mounted at `basePath`, so a bare /admin (e.g. https://academy.cognicsa.com/admin) would otherwise be a 404.
  async redirects() {
    return basePath ? [{ source: "/admin/:path*", destination: `${basePath}/admin/:path*`, basePath: false as const, permanent: false }] : [];
  },
  async headers() {
    return [{ source: "/admin/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }, { key: "Cache-Control", value: "no-store" }] }];
  },
};

export default nextConfig;
