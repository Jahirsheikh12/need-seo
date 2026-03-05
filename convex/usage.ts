import { mutationGeneric, queryGeneric } from "convex/server";

export const getByUser = queryGeneric(async (ctx, args: { userId: string }) => {
  const row = await ctx.db
    .query("usage_counters")
    .withIndex("by_user", (q) => q.eq("userId", args.userId))
    .first();

  if (!row) return null;
  return {
    userId: row.userId,
    tier: row.tier,
    scansUsedThisMonth: row.scansUsedThisMonth,
    bulkRunsUsedThisMonth: row.bulkRunsUsedThisMonth,
    aiCreditsUsedThisMonth: row.aiCreditsUsedThisMonth,
    periodKey: row.periodKey,
  };
});

export const upsert = mutationGeneric(async (ctx, args: {
  userId: string;
  tier: "FREE" | "PRO" | "AI";
  scansUsedThisMonth: number;
  bulkRunsUsedThisMonth: number;
  aiCreditsUsedThisMonth: number;
  periodKey: string;
}) => {
  const row = await ctx.db
    .query("usage_counters")
    .withIndex("by_user", (q) => q.eq("userId", args.userId))
    .first();

  if (!row) {
    await ctx.db.insert("usage_counters", args);
    return args;
  }

  await ctx.db.patch(row._id, args);
  return args;
});
