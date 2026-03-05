import { mutationGeneric, queryGeneric } from "convex/server";

export const saveEvent = mutationGeneric(async (ctx, args: {
  eventId: string;
  provider: "dodo";
  eventType: string;
  rawPayload: string;
  signatureValid: boolean;
  processed: boolean;
  createdAt: number;
  error?: string;
}) => {
  const row = await ctx.db
    .query("webhook_events")
    .withIndex("by_event_id", (q) => q.eq("eventId", args.eventId))
    .first();

  if (!row) {
    await ctx.db.insert("webhook_events", args);
    return true;
  }

  await ctx.db.patch(row._id, args);
  return true;
});

export const upsertSubscription = mutationGeneric(async (ctx, args: {
  userId: string;
  provider: "dodo";
  customerId: string;
  subscriptionId: string;
  status: string;
  plan: "FREE" | "PRO" | "AI";
  currentPeriodStart: number;
  currentPeriodEnd: number;
  updatedAt: number;
}) => {
  const row = await ctx.db
    .query("subscriptions")
    .withIndex("by_subscription", (q) => q.eq("subscriptionId", args.subscriptionId))
    .first();

  if (!row) {
    await ctx.db.insert("subscriptions", args);
    return true;
  }

  await ctx.db.patch(row._id, args);
  return true;
});

export const getEventByEventId = queryGeneric(async (ctx, args: { eventId: string }) => {
  const row = await ctx.db
    .query("webhook_events")
    .withIndex("by_event_id", (q) => q.eq("eventId", args.eventId))
    .first();

  if (!row) return null;
  return {
    id: row.eventId,
    provider: row.provider,
    eventType: row.eventType,
    rawPayload: row.rawPayload,
    signatureValid: row.signatureValid,
    processed: row.processed,
    createdAt: row.createdAt,
    error: row.error,
  };
});
