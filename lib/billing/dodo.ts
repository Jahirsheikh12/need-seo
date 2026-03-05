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
}

export function toWebhookAudit(rawPayload: string, signatureValid: boolean, eventType: string): WebhookAuditEvent {
  return {
    id: randomUUID(),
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

function toSubscriptionStatus(status: string | undefined): SubscriptionRecord["status"] {
  const normalized = (status ?? "active").toLowerCase();
  if (
    normalized === "active" ||
    normalized === "trialing" ||
    normalized === "past_due" ||
    normalized === "canceled" ||
    normalized === "incomplete"
  ) {
    return normalized;
  }
  return "active";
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
