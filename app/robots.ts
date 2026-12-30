import type { MetadataRoute } from "next";
import { env } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: ["/", "/api/og/"], disallow: ["/api/", "/dashboard", "/projects", "/settings/", "/print/"] },
    sitemap: `${env.appUrl}/sitemap.xml`,
  };
}
