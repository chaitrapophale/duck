import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  serverExternalPackages: ["@libsql/client", "@modelcontextprotocol/sdk"],
  outputFileTracingRoot: process.cwd(),
};

export default nextConfig;
