import { mutationGeneric, queryGeneric } from "convex/server";

export const saveEvent = mutationGeneric(async (ctx, args: {
  eventId: string;
  route: string;
  key: string;
  reason: string;
  blocked: boolean;
  createdAt: number;
  retryAfterSeconds?: number;
  ip?: string;
  userId?: string;
  userAgent?: string;
}) => {
  const row = await ctx.db
    .query("rate_limit_events")
    .withIndex("by_event_id", (q) => q.eq("eventId", args.eventId))
    .first();

  if (!row) {
    await ctx.db.insert("rate_limit_events", args);
    return true;
  }

  await ctx.db.patch(row._id, args);
  return true;
});

export const listRecent = queryGeneric(async (ctx, args: {
  limit?: number;
  route?: string;
}) => {
  const cap = Math.max(1, Math.min(args.limit ?? 50, 200));
  const rows = args.route
    ? await ctx.db
        .query("rate_limit_events")
        .withIndex("by_route", (q) => q.eq("route", args.route as string))
        .collect()
    : await ctx.db.query("rate_limit_events").collect();

  return rows
    .sort((left, right) => right.createdAt - left.createdAt)
    .slice(0, cap)
    .map((row) => ({
      id: row.eventId,
      route: row.route,
      key: row.key,
      reason: row.reason,
      blocked: row.blocked,
      createdAt: row.createdAt,
      retryAfterSeconds: row.retryAfterSeconds,
      ip: row.ip,
      userId: row.userId,
      userAgent: row.userAgent,
    }));
});
