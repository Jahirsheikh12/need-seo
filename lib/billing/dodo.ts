import { randomUUID } from "node:crypto";
import type { PlanTier, SubscriptionRecord, WebhookAuditEvent } from "@/lib/contracts";
import { now } from "@/lib/core/time";
import { planFromDodoProduct } from "@/lib/plans";

export interface DodoWebhookPayload {
  id?: string;
  type?: string;
  data?: {
    customer_id?: string;
    subscription_id?: string;
    status?: SubscriptionRecord["status"];
    metadata?: {
      userId?: string;
    };
    product_id?: string;
    current_period_start?: number;
    current_period_end?: number;
  };
}

export function parseDodoPayload(raw: string): DodoWebhookPayload {
  try {
    return JSON.parse(raw) as DodoWebhookPayload;
  } catch {
    return {};
  }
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

export function mapPlanFromEvent(payload: DodoWebhookPayload): PlanTier {
  return planFromDodoProduct(payload.data?.product_id);
}
