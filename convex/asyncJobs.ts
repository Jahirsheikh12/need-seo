import { mutationGeneric, queryGeneric } from "convex/server";

export const save = mutationGeneric(
  async (
    ctx,
    args: {
      jobId: string;
      userId: string;
      type: "SCAN" | "BULK_SCAN" | "COMPARE" | "AI_SUITE";
      status: "QUEUED" | "RUNNING" | "RETRY" | "COMPLETED" | "FAILED";
      payloadJson: string;
      outputJson?: string;
      attempts: number;
      maxAttempts: number;
      nextRunAt: number;
      lastError?: string;
      createdAt: number;
      updatedAt: number;
      startedAt?: number;
      completedAt?: number;
    },
  ) => {
    const row = await ctx.db
      .query("async_jobs")
      .withIndex("by_job_id", (q) => q.eq("jobId", args.jobId))
      .first();

    if (!row) {
      await ctx.db.insert("async_jobs", args);
      return true;
    }

    await ctx.db.patch(row._id, args);
    return true;
  },
);

export const getByJobId = queryGeneric(async (ctx, args: { jobId: string }) => {
  const row = await ctx.db
    .query("async_jobs")
    .withIndex("by_job_id", (q) => q.eq("jobId", args.jobId))
    .first();
  if (!row) return null;
  return {
    id: row.jobId,
    userId: row.userId,
    type: row.type,
    status: row.status,
    payloadJson: row.payloadJson,
    outputJson: row.outputJson,
    attempts: row.attempts,
    maxAttempts: row.maxAttempts,
    nextRunAt: row.nextRunAt,
    lastError: row.lastError,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    startedAt: row.startedAt,
    completedAt: row.completedAt,
  };
});

export const listByUser = queryGeneric(async (ctx, args: { userId: string }) => {
  const rows = await ctx.db
    .query("async_jobs")
    .withIndex("by_user", (q) => q.eq("userId", args.userId))
    .collect();

  return rows
    .sort((left, right) => right.updatedAt - left.updatedAt)
    .map((row) => ({
      id: row.jobId,
      userId: row.userId,
      type: row.type,
      status: row.status,
      payloadJson: row.payloadJson,
      outputJson: row.outputJson,
      attempts: row.attempts,
      maxAttempts: row.maxAttempts,
      nextRunAt: row.nextRunAt,
      lastError: row.lastError,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      startedAt: row.startedAt,
      completedAt: row.completedAt,
    }));
});

export const listReady = queryGeneric(async (ctx, args: { nowTs: number; limit: number }) => {
  const rows = await ctx.db
    .query("async_jobs")
    .withIndex("by_next_run", (q) => q.lte("nextRunAt", args.nowTs))
    .collect();

  return rows
    .filter((row) => row.status === "QUEUED" || row.status === "RETRY")
    .sort((left, right) => left.nextRunAt - right.nextRunAt)
    .slice(0, Math.min(Math.max(args.limit, 1), 100))
    .map((row) => ({
      id: row.jobId,
      userId: row.userId,
      type: row.type,
      status: row.status,
      payloadJson: row.payloadJson,
      outputJson: row.outputJson,
      attempts: row.attempts,
      maxAttempts: row.maxAttempts,
      nextRunAt: row.nextRunAt,
      lastError: row.lastError,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      startedAt: row.startedAt,
      completedAt: row.completedAt,
    }));
});

export const listAll = queryGeneric(async (ctx, args: { limit?: number }) => {
  const limit = Math.min(Math.max(args.limit ?? 500, 1), 2000);
  const rows = await ctx.db.query("async_jobs").withIndex("by_next_run").collect();
  return rows
    .sort((left, right) => right.updatedAt - left.updatedAt)
    .slice(0, limit)
    .map((row) => ({
      id: row.jobId,
      userId: row.userId,
      type: row.type,
      status: row.status,
      payloadJson: row.payloadJson,
      outputJson: row.outputJson,
      attempts: row.attempts,
      maxAttempts: row.maxAttempts,
      nextRunAt: row.nextRunAt,
      lastError: row.lastError,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      startedAt: row.startedAt,
      completedAt: row.completedAt,
    }));
});
