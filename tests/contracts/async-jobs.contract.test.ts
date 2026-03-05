import { describe, expect, it } from "bun:test";
import { createAsyncJob, nextRetryTime } from "../../lib/async-jobs";

describe("async jobs contracts", () => {
  it("creates queued async job record with serialized payload", () => {
    const job = createAsyncJob({
      userId: "user_123",
      type: "SCAN",
      payload: { url: "https://example.com" },
    });

    expect(job.userId).toBe("user_123");
    expect(job.type).toBe("SCAN");
    expect(job.status).toBe("QUEUED");
    expect(job.attempts).toBe(0);
    expect(job.maxAttempts).toBe(3);
    expect(typeof job.id).toBe("string");

    const payload = JSON.parse(job.payloadJson) as { url?: string };
    expect(payload.url).toBe("https://example.com");
  });

  it("computes increasing retry timestamps", () => {
    const first = nextRetryTime(1);
    const second = nextRetryTime(2);
    expect(second).toBeGreaterThan(first);
  });
});
