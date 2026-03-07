import { mutationGeneric, queryGeneric } from "convex/server";
import { normalizeAiModelOverride, normalizeAiPreferenceProvider } from "@/lib/ai/provider";

function toUserProfile(row: {
  externalId: string;
  email?: string;
  name?: string;
  locale: string;
  plan: "FREE" | "PRO" | "AI";
  aiProviderPreference?: "system" | "openai" | "openrouter";
  aiModelPreference?: string;
  createdAt: number;
  updatedAt: number;
}) {
  return {
    id: row.externalId,
    email: row.email,
    name: row.name,
    locale: row.locale,
    plan: row.plan,
    aiPreferences: {
      provider: normalizeAiPreferenceProvider(row.aiProviderPreference),
      ...(normalizeAiModelOverride(row.aiModelPreference) ? { model: normalizeAiModelOverride(row.aiModelPreference) } : {}),
    },
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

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
    return toUserProfile(existing);
  }

  const now = Date.now();
  await ctx.db.insert("users", {
    externalId: args.userId,
    email: args.email,
    name: args.name,
    locale: args.locale ?? "en-US",
    plan: "FREE",
    aiProviderPreference: "system",
    createdAt: now,
    updatedAt: now,
  });

  return toUserProfile({
    externalId: args.userId,
    email: args.email,
    name: args.name,
    locale: args.locale ?? "en-US",
    plan: "FREE",
    aiProviderPreference: "system",
    createdAt: now,
    updatedAt: now,
  });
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
      aiProviderPreference: "system",
      createdAt: now,
      updatedAt: now,
    });
    return toUserProfile({
      externalId: args.userId,
      locale: "en-US",
      plan: args.plan,
      aiProviderPreference: "system",
      createdAt: now,
      updatedAt: now,
    });
  }

  await ctx.db.patch(row._id, {
    plan: args.plan,
    updatedAt: now,
  });

  return toUserProfile({
    ...row,
    plan: args.plan,
    updatedAt: now,
  });
});

export const updateAiPreferences = mutationGeneric(async (ctx, args: {
  userId: string;
  provider: "system" | "openai" | "openrouter";
  model?: string;
}) => {
  const row = await ctx.db
    .query("users")
    .withIndex("by_external_id", (q) => q.eq("externalId", args.userId))
    .first();

  const now = Date.now();
  const nextModel = normalizeAiModelOverride(args.model);
  if (!row) {
    await ctx.db.insert("users", {
      externalId: args.userId,
      locale: "en-US",
      plan: "FREE",
      aiProviderPreference: args.provider,
      ...(nextModel ? { aiModelPreference: nextModel } : {}),
      createdAt: now,
      updatedAt: now,
    });

    return toUserProfile({
      externalId: args.userId,
      locale: "en-US",
      plan: "FREE",
      aiProviderPreference: args.provider,
      ...(nextModel ? { aiModelPreference: nextModel } : {}),
      createdAt: now,
      updatedAt: now,
    });
  }

  await ctx.db.patch(row._id, {
    aiProviderPreference: args.provider,
    aiModelPreference: nextModel,
    updatedAt: now,
  });

  return toUserProfile({
    ...row,
    aiProviderPreference: args.provider,
    aiModelPreference: nextModel,
    updatedAt: now,
  });
});

export const listAll = queryGeneric(async (ctx) => {
  const rows = await ctx.db.query("users").collect();
  return rows.map(toUserProfile);
});
