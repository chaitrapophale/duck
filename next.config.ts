import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  serverExternalPackages: ["@libsql/client"],
  outputFileTracingRoot: process.cwd(),
};

export default nextConfig;
