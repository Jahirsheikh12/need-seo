import { cloudflare, type FileBucket } from "@/lib/cloudflare";

/** The private R2 bucket. `next dev` gets a local copy of it, kept in .wrangler. */
export function files(): FileBucket {
  const bucket = cloudflare()?.env.FILES;
  if (!bucket) throw new Error("The FILES bucket is missing: run the app with `bun dev` or on Cloudflare.");
  return bucket;
}
