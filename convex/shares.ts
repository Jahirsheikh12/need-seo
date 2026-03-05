import { mutationGeneric, queryGeneric } from "convex/server";

export const save = mutationGeneric(async (ctx, args: {
  token: string;
  scanId: string;
  userId: string;
  createdAt: number;
  expiresAt?: number;
}) => {
  const row = await ctx.db
    .query("share_tokens")
    .withIndex("by_token", (q) => q.eq("token", args.token))
    .first();

  if (!row) {
    await ctx.db.insert("share_tokens", args);
    return true;
  }

  await ctx.db.patch(row._id, args);
  return true;
});

export const getByToken = queryGeneric(async (ctx, args: { token: string }) => {
  const row = await ctx.db
    .query("share_tokens")
    .withIndex("by_token", (q) => q.eq("token", args.token))
    .first();

  if (!row) return null;
  return {
    token: row.token,
    scanId: row.scanId,
    userId: row.userId,
    createdAt: row.createdAt,
    expiresAt: row.expiresAt,
  };
});
