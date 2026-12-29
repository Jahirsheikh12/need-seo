import { beforeEach, describe, expect, it } from "bun:test";
import { createAsyncJob, nextRetryTime, runNextJob } from "../../lib/async-jobs";
import { claimAsyncJob, getAsyncJob, getOrCreateUser, getUsage, reserveUsage, saveAsyncJob } from "../../lib/store";
import { resetDb } from "./db";

const scanJob = (url = "http://127.0.0.1") => createAsyncJob({ userId: "user-1", type: "SCAN", payload: { url } });

describe("async jobs contracts", () => {
  beforeEach(async () => {
    await resetDb();
    await getOrCreateUser("user-1");
  });

  it("creates queued async job record with serialized payload", () => {
    const job = scanJob("https://example.com");
    expect(job).toMatchObject({ userId: "user-1", type: "SCAN", status: "QUEUED", attempts: 0, maxAttempts: 3 });
    expect(JSON.parse(job.payloadJson)).toEqual({ url: "https://example.com" });
  });

  it("computes increasing retry timestamps", () => {
    expect(nextRetryTime(2)).toBeGreaterThan(nextRetryTime(1));
  });

  it("gives each job to one worker only", async () => {
    const jobs = [scanJob(), scanJob(), scanJob()];
    for (const job of jobs) await saveAsyncJob(job);

    const claimed = (await Promise.all(Array.from({ length: 8 }, () => claimAsyncJob()))).filter(Boolean);
    // Workers that collide skip on; the next run takes what they left
    while (true) {
      const job = await claimAsyncJob();
      if (!job) break;
      claimed.push(job);
    }
    expect(claimed.map((job) => job!.id).sort()).toEqual(jobs.map((job) => job.id).sort());
    expect(claimed.every((job) => job!.status === "RUNNING" && job!.attempts === 1)).toBe(true);
  });

  it("leaves jobs that aren't due, and takes over from a worker that died", async () => {
    const later = { ...scanJob(), nextRunAt: Date.now() + 60_000 };
    const running = { ...scanJob(), status: "RUNNING" as const, attempts: 1 };
    const dead = { ...running, id: "dead", updatedAt: Date.now() - 16 * 60_000 };
    for (const job of [later, running, dead]) await saveAsyncJob(job);

    expect(await claimAsyncJob(later.id)).toBeUndefined();
    expect(await claimAsyncJob()).toMatchObject({ id: "dead", attempts: 2 });
    expect(await claimAsyncJob()).toBeUndefined();
  });

  it("gives the use back when the site couldn't be audited", async () => {
    await reserveUsage("user-1", "scan");
    const job = scanJob();
    await saveAsyncJob(job);

    expect(await runNextJob("test", job.id)).toBe("completed");
    expect(JSON.parse((await getAsyncJob(job.id))!.outputJson!)).toMatchObject({ status: "FAILED" });
    expect((await getUsage("user-1")).scansUsedThisMonth).toBe(0);
  });

  it("retries a job that breaks, then fails it and gives the use back", async () => {
    await reserveUsage("user-1", "ai");
    const job = createAsyncJob({ userId: "user-1", type: "AI_SUITE", payload: { scanId: "gone" }, maxAttempts: 2 });
    await saveAsyncJob(job);

    expect(await runNextJob("test")).toBe("retried");
    expect(await runNextJob("test")).toBeUndefined();
    expect((await getUsage("user-1")).aiCreditsUsedThisMonth).toBe(1);

    await saveAsyncJob({ ...(await getAsyncJob(job.id))!, nextRunAt: Date.now() });
    expect(await runNextJob("test")).toBe("failed");
    expect(await getAsyncJob(job.id)).toMatchObject({ status: "FAILED", lastError: "Scan not found" });
    expect((await getUsage("user-1")).aiCreditsUsedThisMonth).toBe(0);
  });
});
