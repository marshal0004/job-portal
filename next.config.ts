import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
  // API proxying is handled by the route handler at /api/v1/[...path]/route.ts
  // which auto-starts the FastAPI backend process
};

export default nextConfig;
