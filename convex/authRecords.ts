import { mutationGeneric, queryGeneric } from "convex/server";

export const listByModel = queryGeneric(async (ctx, args: { model: string }) => {
  return await ctx.db
    .query("auth_records")
    .withIndex("by_model", (q) => q.eq("model", args.model))
    .collect();
});

export const insert = mutationGeneric(async (ctx, args: {
  model: string;
  entityId: string;
  payload: unknown;
  createdAt: number;
  updatedAt: number;
}) => {
  return await ctx.db.insert("auth_records", {
    model: args.model,
    entityId: args.entityId,
    payload: args.payload,
    createdAt: args.createdAt,
    updatedAt: args.updatedAt,
  });
});

export const patch = mutationGeneric(async (ctx, args: {
  docId: string;
  entityId: string;
  payload: unknown;
  updatedAt: number;
}) => {
  await ctx.db.patch(args.docId as never, {
    entityId: args.entityId,
    payload: args.payload,
    updatedAt: args.updatedAt,
  });
  return true;
});

export const deleteByDocIds = mutationGeneric(async (ctx, args: {
  docIds: string[];
}) => {
  for (const id of args.docIds) {
    await ctx.db.delete(id as never);
  }
  return args.docIds.length;
});
