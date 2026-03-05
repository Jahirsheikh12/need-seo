import { mutationGeneric, queryGeneric } from "convex/server";

export const save = mutationGeneric(async (ctx, args: {
  jobId: string;
  userId: string;
  urlsJson: string;
  scanIdsJson: string;
  status: string;
  winnerScanId?: string;
  createdAt: number;
  updatedAt: number;
}) => {
  const row = await ctx.db
    .query("compare_jobs")
    .withIndex("by_job_id", (q) => q.eq("jobId", args.jobId))
    .first();

  if (!row) {
    await ctx.db.insert("compare_jobs", args);
    return true;
  }

  await ctx.db.patch(row._id, args);
  return true;
});

export const listByUser = queryGeneric(async (ctx, args: { userId: string }) => {
  const rows = await ctx.db
    .query("compare_jobs")
    .withIndex("by_user", (q) => q.eq("userId", args.userId))
    .collect();

  return rows
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .map((row) => ({
      id: row.jobId,
      userId: row.userId,
      urlsJson: row.urlsJson,
      scanIdsJson: row.scanIdsJson,
      status: row.status,
      winnerScanId: row.winnerScanId,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }));
});
