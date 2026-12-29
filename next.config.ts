import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1", "localhost", "http://127.0.0.1:3020", "http://localhost:3020"],
  // Development's in-memory database loads its own files from disk, which bundling breaks
  serverExternalPackages: ["@electric-sql/pglite"],
};

export default nextConfig;
