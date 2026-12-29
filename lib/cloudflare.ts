import { getCloudflareContext } from "@opennextjs/cloudflare";

/** The parts of an R2 bucket we use. */
export interface FileBucket {
  put(key: string, body: string | Uint8Array): Promise<unknown>;
  get(key: string): Promise<{ body: ReadableStream } | null>;
}

/** The parts of a queue we use. */
export interface JobQueue {
  send(message: { jobId: string }, options?: { delaySeconds?: number }): Promise<unknown>;
}

type Cloudflare = { env: { FILES?: FileBucket; JOBS?: JobQueue }; ctx: object };

/** Cloudflare's bindings and this request's context, or undefined where there is no Cloudflare runtime. */
export function cloudflare(): Cloudflare | undefined {
  try {
    return getCloudflareContext() as unknown as Cloudflare;
  } catch {
    return undefined;
  }
}
