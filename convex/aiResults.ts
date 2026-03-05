import { mutationGeneric, queryGeneric } from "convex/server";

export const save = mutationGeneric(async (ctx, args: {
  scanId: string;
  userId: string;
  generatedAt: number;
  resultJson: string;
}) => {
  const row = await ctx.db
    .query("ai_results")
    .withIndex("by_scan_id", (q) => q.eq("scanId", args.scanId))
    .first();

  if (!row) {
    await ctx.db.insert("ai_results", args);
    return true;
  }

  await ctx.db.patch(row._id, args);
  return true;
});

export const getByScanId = queryGeneric(async (ctx, args: { scanId: string }) => {
  const row = await ctx.db
    .query("ai_results")
    .withIndex("by_scan_id", (q) => q.eq("scanId", args.scanId))
    .first();

  if (!row) return null;
  return row.resultJson;
});
