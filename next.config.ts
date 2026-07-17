import type { NextConfig } from "next";

const isMobile = process.env.BUILD_TARGET === "mobile";

const nextConfig: NextConfig = {
  output: isMobile ? "export" : "standalone",
  trailingSlash: isMobile,
  env: {
    NEXT_PUBLIC_MAP_OF_US_STORAGE_MODE: isMobile ? "oss" : "server",
  },
  outputFileTracingExcludes: isMobile ? undefined : {
    "/*": ["data/*.private.json"],
  },
  serverExternalPackages: isMobile ? undefined : ["ali-oss", "mysql2"],
  images: {
    unoptimized: isMobile,
    remotePatterns: [
      { protocol: "https", hostname: "**.aliyuncs.com" },
      { protocol: "http", hostname: "**.aliyuncs.com" },
      { protocol: "https", hostname: "photos.momojason.online" },
    ],
  },
};

export default nextConfig;
