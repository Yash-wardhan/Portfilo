import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  experimental: {
    // The site's CSS (~16 KB, Tailwind) arrives inside the HTML instead of as a second,
    // render-blocking request: first paint no longer waits on a round trip. Production only.
    inlineCss: true,
  },
  partialPrefetching: true,
  async headers() {
    // Not content-hashed, so not immutable: a day fresh, then served stale while it revalidates.
    const day = [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }];
    return [
      { source: "/map/:path*", headers: day },
      { source: "/vendor/:path*", headers: day },
      // The service worker itself must always be checked for updates.
      { source: "/map-sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
    ];
  },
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
