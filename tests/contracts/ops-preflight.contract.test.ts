import { describe, expect, it } from "bun:test";
import { evaluateOpsPreflight } from "../../lib/ops-preflight";

describe("ops preflight contracts", () => {
  it("passes production readiness when all required production values are present", () => {
    const snapshot = evaluateOpsPreflight(
      {
        appUrl: "https://app.example.com",
        betterAuthSecret: "a".repeat(48),
        convexUrl: "https://example.convex.cloud",
        convexAdminKey: "admin-key",
        openAiApiKey: "sk-live-123",
        pagespeedApiKey: "psi-key",
        billingMode: "live",
        dodoApiKey: "dodo-live-key",
        dodoEnvironment: "live_mode",
        dodoWebhookKey: "whsec_123",
        dodoProProductId: "pro_123",
        dodoAiProductId: "ai_123",
        billingReconcileToken: "ops-token-123",
        cronSecret: "cron-token-456",
        r2AccountId: "acc_123",
        r2AccessKeyId: "access_123",
        r2SecretAccessKey: "secret_123",
        r2Bucket: "exports",
        r2PublicBaseUrl: "https://cdn.example.com",
        opsAlertWebhookUrl: "https://hooks.example.com/ops",
      },
      "production",
      1_700_000_000_000,
    );

    expect(snapshot.ok).toBe(true);
    expect(snapshot.summary.fail).toBe(0);
    expect(snapshot.target).toBe("production");
  });

  it("fails production when critical secrets/config are missing", () => {
    const snapshot = evaluateOpsPreflight(
      {
        appUrl: "http://localhost:3000",
        betterAuthSecret: "change-me-in-production",
        billingMode: "live",
        dodoEnvironment: "test_mode",
        billingReconcileToken: "same-token",
        cronSecret: "same-token",
      },
      "production",
      1_700_000_000_000,
    );

    expect(snapshot.ok).toBe(false);
    expect(snapshot.summary.fail).toBeGreaterThan(0);
    expect(snapshot.blockers.some((entry) => entry.includes("better_auth_secret"))).toBe(true);
    expect(snapshot.blockers.some((entry) => entry.includes("internal_tokens_unique"))).toBe(true);
    expect(snapshot.blockers.some((entry) => entry.includes("dodo_environment"))).toBe(true);
  });

  it("warns for mock billing mode on production target", () => {
    const snapshot = evaluateOpsPreflight(
      {
        appUrl: "https://app.example.com",
        betterAuthSecret: "b".repeat(48),
        convexUrl: "https://example.convex.cloud",
        billingMode: "mock",
        billingReconcileToken: "ops-token-123",
        cronSecret: "cron-token-456",
        openAiApiKey: "sk-test-123",
        r2AccountId: "acc_123",
        r2AccessKeyId: "access_123",
        r2SecretAccessKey: "secret_123",
        r2Bucket: "exports",
      },
      "production",
      1_700_000_000_000,
    );

    expect(snapshot.summary.fail).toBe(0);
    expect(snapshot.summary.warn).toBeGreaterThan(0);
    const billingCheck = snapshot.checks.find((check) => check.key === "billing_mode");
    expect(billingCheck?.status).toBe("warn");
  });
});
