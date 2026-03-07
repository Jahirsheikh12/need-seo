import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  users: defineTable({
    externalId: v.string(),
    email: v.optional(v.string()),
    name: v.optional(v.string()),
    locale: v.string(),
    plan: v.union(v.literal("FREE"), v.literal("PRO"), v.literal("AI")),
    aiProviderPreference: v.optional(v.union(v.literal("system"), v.literal("openai"), v.literal("openrouter"))),
    aiModelPreference: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_external_id", ["externalId"]),

  usage_counters: defineTable({
    userId: v.string(),
    periodKey: v.string(),
    scansUsedThisMonth: v.number(),
    bulkRunsUsedThisMonth: v.number(),
    aiCreditsUsedThisMonth: v.number(),
    tier: v.union(v.literal("FREE"), v.literal("PRO"), v.literal("AI")),
  }).index("by_user", ["userId"]),

  scans: defineTable({
    scanId: v.string(),
    userId: v.string(),
    completedAt: v.number(),
    status: v.string(),
    reportJson: v.string(),
  })
    .index("by_scan_id", ["scanId"])
    .index("by_user", ["userId"]),

  scan_checks: defineTable({
    scanId: v.string(),
    userId: v.string(),
    key: v.string(),
    category: v.string(),
    severity: v.string(),
    scoreImpact: v.number(),
    title: v.string(),
    recommendation: v.string(),
    description: v.string(),
    evidenceJson: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_scan", ["scanId"])
    .index("by_scan_key", ["scanId", "key"])
    .index("by_user", ["userId"]),

  bulk_jobs: defineTable({
    jobId: v.string(),
    userId: v.string(),
    urlsJson: v.string(),
    scanIdsJson: v.string(),
    status: v.string(),
    summaryJson: v.string(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_job_id", ["jobId"])
    .index("by_user", ["userId"]),

  compare_jobs: defineTable({
    jobId: v.string(),
    userId: v.string(),
    urlsJson: v.string(),
    scanIdsJson: v.string(),
    status: v.string(),
    winnerScanId: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_job_id", ["jobId"])
    .index("by_user", ["userId"]),

  async_jobs: defineTable({
    jobId: v.string(),
    userId: v.string(),
    type: v.union(v.literal("SCAN"), v.literal("BULK_SCAN"), v.literal("COMPARE"), v.literal("AI_SUITE")),
    status: v.union(
      v.literal("QUEUED"),
      v.literal("RUNNING"),
      v.literal("RETRY"),
      v.literal("COMPLETED"),
      v.literal("FAILED"),
    ),
    payloadJson: v.string(),
    outputJson: v.optional(v.string()),
    attempts: v.number(),
    maxAttempts: v.number(),
    nextRunAt: v.number(),
    lastError: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
    startedAt: v.optional(v.number()),
    completedAt: v.optional(v.number()),
  })
    .index("by_job_id", ["jobId"])
    .index("by_user", ["userId"])
    .index("by_next_run", ["nextRunAt"])
    .index("by_status", ["status"]),

  ai_results: defineTable({
    scanId: v.string(),
    userId: v.string(),
    generatedAt: v.number(),
    resultJson: v.string(),
  }).index("by_scan_id", ["scanId"]),

  share_tokens: defineTable({
    token: v.string(),
    scanId: v.string(),
    userId: v.string(),
    createdAt: v.number(),
    expiresAt: v.optional(v.number()),
  }).index("by_token", ["token"]),

  exports: defineTable({
    exportId: v.string(),
    userId: v.string(),
    scanId: v.string(),
    format: v.union(v.literal("md"), v.literal("json"), v.literal("pdf")),
    r2Key: v.optional(v.string()),
    body: v.optional(v.string()),
    expiresAt: v.number(),
    createdAt: v.number(),
  }).index("by_export_id", ["exportId"]),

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
  })
    .index("by_user", ["userId"])
    .index("by_subscription", ["subscriptionId"]),

  webhook_events: defineTable({
    eventId: v.string(),
    provider: v.literal("dodo"),
    eventType: v.string(),
    rawPayload: v.string(),
    signatureValid: v.boolean(),
    processed: v.boolean(),
    createdAt: v.number(),
    error: v.optional(v.string()),
  }).index("by_event_id", ["eventId"]),

  rate_limit_events: defineTable({
    eventId: v.string(),
    route: v.string(),
    key: v.string(),
    reason: v.string(),
    blocked: v.boolean(),
    createdAt: v.number(),
    retryAfterSeconds: v.optional(v.number()),
    ip: v.optional(v.string()),
    userId: v.optional(v.string()),
    userAgent: v.optional(v.string()),
  })
    .index("by_event_id", ["eventId"])
    .index("by_route", ["route"])
    .index("by_created_at", ["createdAt"]),

  ops_events: defineTable({
    eventId: v.string(),
    route: v.string(),
    event: v.string(),
    level: v.union(v.literal("info"), v.literal("warn"), v.literal("error")),
    userId: v.optional(v.string()),
    metadataJson: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_event_id", ["eventId"])
    .index("by_route", ["route"])
    .index("by_created_at", ["createdAt"]),

  idempotency_keys: defineTable({
    route: v.string(),
    key: v.string(),
    userId: v.string(),
    payloadHash: v.string(),
    statusCode: v.number(),
    responseJson: v.string(),
    createdAt: v.number(),
    expiresAt: v.number(),
  })
    .index("by_route_key_user", ["route", "key", "userId"])
    .index("by_expires_at", ["expiresAt"]),

  auth_records: defineTable({
    model: v.string(),
    entityId: v.string(),
    payload: v.any(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_model", ["model"])
    .index("by_model_entity", ["model", "entityId"]),
});
