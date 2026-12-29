import { getCloudflareContext } from "@opennextjs/cloudflare";

/** The parts of an R2 bucket we use. */
export interface FileBucket {
  put(key: string, body: string | Uint8Array): Promise<unknown>;
  get(key: string): Promise<{ body: ReadableStream } | null>;
}

/** Cloudflare's bindings and this request's context, or undefined where there is no Cloudflare runtime. */
export function cloudflare(): { env: { FILES?: FileBucket }; ctx: object } | undefined {
  try {
    return getCloudflareContext() as unknown as { env: { FILES?: FileBucket }; ctx: object };
  } catch {
    return undefined;
  }
}
