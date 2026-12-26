import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    // Large and rarely changed: keep them for a day, then refresh in the background.
    return ["/data/:path*", "/maps/:path*"].map((source) => ({
      source,
      headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
    }));
  },
};

export default nextConfig;
