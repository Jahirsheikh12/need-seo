import { queryGeneric } from "convex/server";

export const getByUser = queryGeneric(async (ctx, args: { userId: string }) => {
  const rows = await ctx.db
    .query("subscriptions")
    .withIndex("by_user", (q) => q.eq("userId", args.userId))
    .collect();

  if (rows.length === 0) return null;
  const latest = rows.sort((a, b) => b.updatedAt - a.updatedAt)[0];
  return {
    userId: latest.userId,
    provider: latest.provider,
    customerId: latest.customerId,
    subscriptionId: latest.subscriptionId,
    status: latest.status,
    plan: latest.plan,
    currentPeriodStart: latest.currentPeriodStart,
    currentPeriodEnd: latest.currentPeriodEnd,
    updatedAt: latest.updatedAt,
  };
});

export const listAll = queryGeneric(async (ctx) => {
  const rows = await ctx.db.query("subscriptions").collect();
  return rows.map((row) => ({
    userId: row.userId,
    provider: row.provider,
    customerId: row.customerId,
    subscriptionId: row.subscriptionId,
    status: row.status,
    plan: row.plan,
    currentPeriodStart: row.currentPeriodStart,
    currentPeriodEnd: row.currentPeriodEnd,
    updatedAt: row.updatedAt,
  }));
});
