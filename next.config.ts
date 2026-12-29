import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
import type { NextConfig } from "next";

const development = process.env.NODE_ENV === "development";

// Keeps test versions out of search results
const testAddress = process.env.NEXT_PUBLIC_APP_URL?.includes(".workers.dev");

const securityHeaders = {
  ...(testAddress ? { "X-Robots-Tag": "noindex" } : {}),
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Content-Security-Policy": [
    "default-src 'self'",
    // React's development build needs eval for debugging; production never gets it
    `script-src 'self' 'unsafe-inline'${development ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: https:",
    "connect-src 'self' https://www.googleapis.com",
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
  ].join("; "),
};

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1", "localhost", "http://127.0.0.1:3020", "http://localhost:3020"],
  // Development's in-memory database loads its own files from disk, which bundling breaks
  serverExternalPackages: ["@electric-sql/pglite"],
  headers: async () => [
    { source: "/:path*", headers: Object.entries(securityHeaders).map(([key, value]) => ({ key, value })) },
  ],
};

export default nextConfig;

// Local versions of the Cloudflare bindings in wrangler.jsonc
if (development) void initOpenNextCloudflareForDev();
