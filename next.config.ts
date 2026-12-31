import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  serverExternalPackages: ["node:sqlite"],
  outputFileTracingRoot: process.cwd(),
};

export default nextConfig;
