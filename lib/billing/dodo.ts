import { createHash } from "node:crypto";
import { randomUUID } from "node:crypto";
import type { PlanTier, SubscriptionRecord, WebhookAuditEvent } from "@/lib/contracts";
import { now } from "@/lib/core/time";
import { planFromDodoProduct } from "@/lib/plans";

type DodoSubscriptionLike = {
  subscription_id?: string;
  status?: SubscriptionRecord["status"] | string;
  product_id?: string;
  previous_billing_date?: string;
  next_billing_date?: string;
  metadata?: { [key: string]: string | undefined };
  customer?: {
    customer_id?: string;
    metadata?: { [key: string]: string | undefined };
  };
};

export interface DodoWebhookEvent {
  type: string;
  data?: unknown;
  id?: string;
  event_id?: string;
}

type EventLookup = Record<string, unknown>;

function asLookup(value: unknown): EventLookup {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as EventLookup;
  }
  return {};
}

export function getWebhookEventId(rawPayload: string, parsedEvent?: DodoWebhookEvent | null): string {
  const topLevel = asLookup(parsedEvent);
  const eventData = asLookup(topLevel.data);

  const firstCandidate =
    (typeof topLevel.id === "string" && topLevel.id) ||
    (typeof topLevel.event_id === "string" && topLevel.event_id) ||
    (typeof eventData.id === "string" && eventData.id) ||
    (typeof eventData.event_id === "string" && eventData.event_id);

  if (firstCandidate) {
    return firstCandidate;
  }

  return `payload:${createHash("sha256").update(rawPayload).digest("hex")}`;
}

export function toWebhookAudit(
  rawPayload: string,
  signatureValid: boolean,
  eventType: string,
  eventId?: string,
): WebhookAuditEvent {
  return {
    id: eventId ?? randomUUID(),
    provider: "dodo",
    eventType,
    rawPayload,
    signatureValid,
    processed: false,
    createdAt: now(),
  };
}

export function toPlan(productId: string | undefined): PlanTier {
  return planFromDodoProduct(productId);
}

function parseEpochFromIso(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? undefined : parsed;
}

export function toSubscriptionStatus(status: string | undefined): SubscriptionRecord["status"] {
  const normalized = (status ?? "active").toLowerCase();
  switch (normalized) {
    case "active":
      return "active";
    case "trialing":
      return "trialing";
    case "past_due":
      return "past_due";
    case "canceled":
    case "cancelled":
    case "expired":
      return "canceled";
    case "incomplete":
    case "pending":
      return "incomplete";
    case "failed":
    case "on_hold":
      return "past_due";
    default:
      return "incomplete";
  }
}

export function extractSubscriptionEvent(event: DodoWebhookEvent): {
  userId?: string;
  subscription?: SubscriptionRecord;
  plan?: PlanTier;
} {
  if (!event.type.startsWith("subscription.")) {
    return {};
  }

  const payload = (event.data ?? {}) as DodoSubscriptionLike;
  const customerId = payload.customer?.customer_id;
  const subscriptionId = payload.subscription_id;
  const productId = payload.product_id;
  const plan = toPlan(productId);

  const userId =
    payload.metadata?.userId ||
    payload.metadata?.user_id ||
    payload.customer?.metadata?.userId ||
    payload.customer?.metadata?.user_id;

  if (!subscriptionId || !customerId || !userId) {
    return { userId, plan };
  }

  const start = parseEpochFromIso(payload.previous_billing_date) ?? now();
  const end = parseEpochFromIso(payload.next_billing_date) ?? now() + 30 * 24 * 60 * 60 * 1000;

  return {
    userId,
    plan,
    subscription: {
      userId,
      provider: "dodo",
      customerId,
      subscriptionId,
      status: toSubscriptionStatus(payload.status),
      plan,
      currentPeriodStart: start,
      currentPeriodEnd: end,
      updatedAt: now(),
    },
  };
}
