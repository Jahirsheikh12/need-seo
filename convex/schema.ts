import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  users: defineTable({
    externalId: v.string(),
    email: v.optional(v.string()),
    name: v.optional(v.string()),
    locale: v.string(),
    plan: v.union(v.literal("FREE"), v.literal("PRO"), v.literal("AI")),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_external_id", ["externalId"]),
  scans: defineTable({
    userId: v.string(),
    url: v.string(),
    normalizedUrl: v.string(),
    status: v.string(),
    overallScore: v.number(),
    critical: v.number(),
    warnings: v.number(),
    passed: v.number(),
    completedAt: v.number(),
  }).index("by_user", ["userId"]),
  subscriptions: defineTable({
    userId: v.string(),
    provider: v.literal("dodo"),
    customerId: v.string(),
    subscriptionId: v.string(),
    status: v.string(),
    plan: v.union(v.literal("FREE"), v.literal("PRO"), v.literal("AI")),
    currentPeriodStart: v.number(),
    currentPeriodEnd: v.number(),
    updatedAt: v.number(),
  }).index("by_user", ["userId"]),
  usage_counters: defineTable({
    userId: v.string(),
    periodKey: v.string(),
    scansUsedThisMonth: v.number(),
    bulkRunsUsedThisMonth: v.number(),
    aiCreditsUsedThisMonth: v.number(),
    tier: v.union(v.literal("FREE"), v.literal("PRO"), v.literal("AI")),
  }).index("by_user", ["userId"]),
  webhook_events: defineTable({
    provider: v.literal("dodo"),
    eventType: v.string(),
    signatureValid: v.boolean(),
    processed: v.boolean(),
    createdAt: v.number(),
  }),
});
