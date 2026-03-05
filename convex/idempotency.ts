import { mutationGeneric, queryGeneric } from "convex/server";

export const save = mutationGeneric(
  async (
    ctx,
    args: {
      route: string;
      key: string;
      userId: string;
      payloadHash: string;
      statusCode: number;
      responseJson: string;
      createdAt: number;
      expiresAt: number;
    },
  ) => {
    const existing = await ctx.db
      .query("idempotency_keys")
      .withIndex("by_route_key_user", (q) => q.eq("route", args.route))
      .filter((q) =>
        q.and(
          q.eq(q.field("key"), args.key),
          q.eq(q.field("userId"), args.userId),
        ),
      )
      .first();

    if (!existing) {
      await ctx.db.insert("idempotency_keys", args);
      return true;
    }

    await ctx.db.patch(existing._id, args);
    return true;
  },
);

export const get = queryGeneric(
  async (ctx, args: { route: string; key: string; userId: string }) => {
    const row = await ctx.db
      .query("idempotency_keys")
      .withIndex("by_route_key_user", (q) => q.eq("route", args.route))
      .filter((q) =>
        q.and(
          q.eq(q.field("key"), args.key),
          q.eq(q.field("userId"), args.userId),
        ),
      )
      .first();

    if (!row) return null;
    return {
      route: row.route,
      key: row.key,
      userId: row.userId,
      payloadHash: row.payloadHash,
      statusCode: row.statusCode,
      responseJson: row.responseJson,
      createdAt: row.createdAt,
      expiresAt: row.expiresAt,
    };
  },
);
