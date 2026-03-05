import { describe, expect, it } from "bun:test";
import { extractSubscriptionEvent, getWebhookEventId, toSubscriptionStatus } from "../../lib/billing/dodo";

describe("webhook contract: event identity", () => {
  it("uses provider event id when present", () => {
    const raw = JSON.stringify({ type: "subscription.updated", data: { subscription_id: "sub_123" } });
    const eventId = getWebhookEventId(raw, { id: "evt_123", type: "subscription.updated" });
    expect(eventId).toBe("evt_123");
  });

  it("falls back to deterministic payload hash id", () => {
    const raw = JSON.stringify({ type: "subscription.updated", data: { subscription_id: "sub_123" } });
    const a = getWebhookEventId(raw, null);
    const b = getWebhookEventId(raw, null);
    expect(a).toBe(b);
    expect(a.startsWith("payload:")).toBe(true);
  });
});

describe("webhook contract: subscription extraction", () => {
  it("returns empty result for non-subscription events", () => {
    const extracted = extractSubscriptionEvent({
      type: "payment.succeeded",
      data: {},
    });
    expect(extracted.userId).toBeUndefined();
    expect(extracted.subscription).toBeUndefined();
    expect(extracted.plan).toBeUndefined();
  });

  it("extracts user and subscription payload shape", () => {
    const extracted = extractSubscriptionEvent({
      type: "subscription.updated",
      data: {
        subscription_id: "sub_123",
        status: "active",
        product_id: "prod_123",
        previous_billing_date: "2026-03-01T00:00:00.000Z",
        next_billing_date: "2026-04-01T00:00:00.000Z",
        metadata: { userId: "user_123" },
        customer: {
          customer_id: "cus_123",
          metadata: { userId: "user_123" },
        },
      },
    });

    expect(extracted.userId).toBe("user_123");
    expect(extracted.subscription).toBeDefined();
    expect(extracted.subscription?.subscriptionId).toBe("sub_123");
    expect(extracted.subscription?.customerId).toBe("cus_123");
    expect(extracted.subscription?.userId).toBe("user_123");
    expect(extracted.subscription?.status).toBe("active");
    expect(["FREE", "PRO", "AI"]).toContain(extracted.plan);
  });
});

describe("webhook contract: status normalization", () => {
  it("maps provider states conservatively", () => {
    expect(toSubscriptionStatus("active")).toBe("active");
    expect(toSubscriptionStatus("pending")).toBe("incomplete");
    expect(toSubscriptionStatus("on_hold")).toBe("past_due");
    expect(toSubscriptionStatus("failed")).toBe("past_due");
    expect(toSubscriptionStatus("cancelled")).toBe("canceled");
    expect(toSubscriptionStatus("expired")).toBe("canceled");
  });
});
