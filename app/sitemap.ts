import type { MetadataRoute } from "next";
import { env } from "@/lib/env";
import { TOOL_SLUGS } from "@/lib/tools";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "tools", "pricing", ...TOOL_SLUGS, "privacy", "terms"].map((path) => ({ url: `${env.appUrl}/${path}` }));
}
