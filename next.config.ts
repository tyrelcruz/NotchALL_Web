import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  poweredByHeader: false,
  images: {
    // AVIF first for browsers that take it, WebP otherwise
    formats: ["image/avif", "image/webp"],
    // 75 by default; 90 for the notch crops, which are shown zoomed in and are mostly text
    qualities: [75, 90],
  },
  async headers() {
    return [
      {
        // the live demo frame (public/live, rebuilt by tools/live/sync.mjs): keep it out of search results, and let
        // repeat visits reuse it for an hour instead of revalidating ~30 files
        source: "/live/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Cache-Control", value: "public, max-age=3600, stale-while-revalidate=86400" },
        ],
      },
      {
        // captures and their videos: re-capture into new filenames when one has to change at once
        source: "/shots/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
    ];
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
