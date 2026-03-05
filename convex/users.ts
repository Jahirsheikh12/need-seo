import { mutationGeneric, queryGeneric } from "convex/server";

export const getOrCreateUser = mutationGeneric(async (ctx, args: {
  userId: string;
  email?: string;
  name?: string;
  locale?: string;
}) => {
  const existing = await ctx.db
    .query("users")
    .withIndex("by_external_id", (q) => q.eq("externalId", args.userId))
    .first();

  if (existing) {
    return {
      id: existing.externalId,
      email: existing.email,
      name: existing.name,
      locale: existing.locale,
      plan: existing.plan,
      createdAt: existing.createdAt,
      updatedAt: existing.updatedAt,
    };
  }

  const now = Date.now();
  await ctx.db.insert("users", {
    externalId: args.userId,
    email: args.email,
    name: args.name,
    locale: args.locale ?? "en-US",
    plan: "FREE",
    createdAt: now,
    updatedAt: now,
  });

  return {
    id: args.userId,
    email: args.email,
    name: args.name,
    locale: args.locale ?? "en-US",
    plan: "FREE" as const,
    createdAt: now,
    updatedAt: now,
  };
});

export const updatePlan = mutationGeneric(async (ctx, args: {
  userId: string;
  plan: "FREE" | "PRO" | "AI";
}) => {
  const row = await ctx.db
    .query("users")
    .withIndex("by_external_id", (q) => q.eq("externalId", args.userId))
    .first();

  const now = Date.now();
  if (!row) {
    await ctx.db.insert("users", {
      externalId: args.userId,
      locale: "en-US",
      plan: args.plan,
      createdAt: now,
      updatedAt: now,
    });
    return {
      id: args.userId,
      locale: "en-US",
      plan: args.plan,
      createdAt: now,
      updatedAt: now,
    };
  }

  await ctx.db.patch(row._id, {
    plan: args.plan,
    updatedAt: now,
  });

  return {
    id: row.externalId,
    email: row.email,
    name: row.name,
    locale: row.locale,
    plan: args.plan,
    createdAt: row.createdAt,
    updatedAt: now,
  };
});

export const listAll = queryGeneric(async (ctx) => {
  const rows = await ctx.db.query("users").collect();
  return rows.map((row) => ({
    id: row.externalId,
    email: row.email,
    name: row.name,
    locale: row.locale,
    plan: row.plan,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }));
});
