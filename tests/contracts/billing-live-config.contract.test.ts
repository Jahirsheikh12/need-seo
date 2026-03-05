import { describe, expect, it } from "bun:test";
import { liveBillingConfigErrors } from "../../lib/billing/live-config";

describe("billing live config contracts", () => {
  it("returns no errors for valid live billing config", () => {
    const errors = liveBillingConfigErrors(
      { requireWebhookKey: true, requireProductIds: true },
      {
        dodoApiKey: "live-key",
        dodoEnvironment: "live_mode",
        dodoWebhookKey: "whsec_123",
        dodoProProductId: "pro_123",
        dodoAiProductId: "ai_123",
      },
    );

    expect(errors.length).toBe(0);
  });

  it("returns expected errors for missing keys", () => {
    const errors = liveBillingConfigErrors(
      { requireWebhookKey: true, requireProductIds: true },
      {
        dodoEnvironment: "test_mode",
      },
    );

    expect(errors).toContain("DODO_PAYMENTS_API_KEY is required.");
    expect(errors).toContain("DODO_PAYMENTS_ENVIRONMENT must be live_mode when BILLING_MODE=live.");
    expect(errors).toContain("DODO_PAYMENTS_WEBHOOK_KEY is required for live webhook verification.");
    expect(errors).toContain("DODO_PRO_PRODUCT_ID is required for live checkout.");
    expect(errors).toContain("DODO_AI_PRODUCT_ID is required for live checkout.");
  });
});
