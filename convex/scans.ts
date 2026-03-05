import { mutationGeneric, queryGeneric } from "convex/server";

export const save = mutationGeneric(async (ctx, args: {
  scanId: string;
  userId: string;
  completedAt: number;
  status: string;
  reportJson: string;
}) => {
  const row = await ctx.db
    .query("scans")
    .withIndex("by_scan_id", (q) => q.eq("scanId", args.scanId))
    .first();

  if (!row) {
    await ctx.db.insert("scans", args);
    return true;
  }

  await ctx.db.patch(row._id, args);
  return true;
});

export const getByScanId = queryGeneric(async (ctx, args: { scanId: string }) => {
  const row = await ctx.db
    .query("scans")
    .withIndex("by_scan_id", (q) => q.eq("scanId", args.scanId))
    .first();

  if (!row) return null;
  return row.reportJson;
});

export const listByUser = queryGeneric(async (ctx, args: { userId: string }) => {
  const rows = await ctx.db
    .query("scans")
    .withIndex("by_user", (q) => q.eq("userId", args.userId))
    .collect();

  return rows
    .sort((a, b) => b.completedAt - a.completedAt)
    .map((row) => row.reportJson);
});
