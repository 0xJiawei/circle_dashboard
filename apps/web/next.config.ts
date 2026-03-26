import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@circle-monitor/ui", "@circle-monitor/db", "@circle-monitor/analytics"],
  experimental: {
    // Avoid unstable dev-time segment explorer wiring that can break RSC manifest resolution
    // in some Next.js 15.5.x setups. This does not affect production behavior.
    devtoolSegmentExplorer: false,
  },
};

export default nextConfig;
