import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // This folder is the app root (the repository also contains ../api)
  outputFileTracingRoot: __dirname,
};

export default nextConfig;
