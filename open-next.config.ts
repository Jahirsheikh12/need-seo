import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

// No page is regenerated after a build, so the prebuilt ones can come straight from the assets
export default defineCloudflareConfig({ incrementalCache: staticAssetsIncrementalCache });
