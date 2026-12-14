import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  reactStrictMode: true,
  async redirects() {
    return [
      "/leads",
      "/social",
      "/dashboard",
      "/simulator",
      "/executor",
      "/history",
      "/analytics",
      "/settings",
      "/light-dashboard",
    ].map((source) => ({ source, destination: "/", permanent: false }));
  },
};

export default nextConfig;
