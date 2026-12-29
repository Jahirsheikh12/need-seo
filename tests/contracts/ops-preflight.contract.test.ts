import { describe, expect, it } from "bun:test";
import { evaluateOpsPreflight } from "../../lib/ops-preflight";

describe("ops preflight contracts", () => {
  it("passes production readiness when all required production values are present", () => {
    const snapshot = evaluateOpsPreflight(
      {
        appUrl: "https://app.example.com",
        betterAuthSecret: "a".repeat(48),
        databaseUrl: "postgresql://db.example.com/app",
        resendApiKey: "re_123",
        emailFrom: "My SEO <hello@example.com>",
        aiProvider: "openai",
        openAiModel: "gpt-4.1-mini",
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

  it("passes production readiness with openrouter as the configured AI provider", () => {
    const snapshot = evaluateOpsPreflight(
      {
        appUrl: "https://app.example.com",
        betterAuthSecret: "c".repeat(48),
        databaseUrl: "postgresql://db.example.com/app",
        resendApiKey: "re_123",
        emailFrom: "My SEO <hello@example.com>",
        aiProvider: "openrouter",
        openRouterApiKey: "or-key",
        openRouterModel: "google/gemma-3-4b-it:free",
        openRouterSiteUrl: "https://app.example.com",
        openRouterAppName: "my-seo-platform",
        billingMode: "mock",
        billingReconcileToken: "ops-token-123",
        cronSecret: "cron-token-456",
      },
      "production",
      1_700_000_000_000,
    );

    expect(snapshot.summary.fail).toBe(0);
    expect(snapshot.checks.find((check) => check.key === "r2_storage")?.status).toBe("warn");
    expect(snapshot.checks.find((check) => check.key === "openrouter_api_key")?.status).toBe("pass");
    expect(snapshot.checks.find((check) => check.key === "openai_api_key")).toBeUndefined();
  });

  it("fails when ai provider is invalid", () => {
    const snapshot = evaluateOpsPreflight(
      {
        appUrl: "https://app.example.com",
        betterAuthSecret: "d".repeat(48),
        databaseUrl: "postgresql://db.example.com/app",
        resendApiKey: "re_123",
        emailFrom: "My SEO <hello@example.com>",
        aiProvider: "mystery-provider",
        billingMode: "mock",
        billingReconcileToken: "ops-token-123",
        cronSecret: "cron-token-456",
        r2AccountId: "acc_123",
        r2AccessKeyId: "access_123",
        r2SecretAccessKey: "secret_123",
        r2Bucket: "exports",
        openAiApiKey: "sk-test-123",
      },
      "production",
      1_700_000_000_000,
    );

    expect(snapshot.ok).toBe(false);
    expect(snapshot.blockers.some((entry) => entry.includes("ai_provider"))).toBe(true);
  });

  it("warns for mock billing mode on production target", () => {
    const snapshot = evaluateOpsPreflight(
      {
        appUrl: "https://app.example.com",
        betterAuthSecret: "b".repeat(48),
        databaseUrl: "postgresql://db.example.com/app",
        resendApiKey: "re_123",
        emailFrom: "My SEO <hello@example.com>",
        aiProvider: "openai",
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

  it("warns instead of failing when R2 is not configured", () => {
    const snapshot = evaluateOpsPreflight(
      {
        appUrl: "https://app.example.com",
        betterAuthSecret: "e".repeat(48),
        databaseUrl: "postgresql://db.example.com/app",
        resendApiKey: "re_123",
        emailFrom: "My SEO <hello@example.com>",
        aiProvider: "openai",
        openAiApiKey: "sk-test-123",
        billingMode: "mock",
        billingReconcileToken: "ops-token-123",
        cronSecret: "cron-token-456",
      },
      "production",
      1_700_000_000_000,
    );

    const r2Check = snapshot.checks.find((check) => check.key === "r2_storage");
    expect(r2Check?.status).toBe("warn");
    expect(snapshot.blockers.some((entry) => entry.includes("r2_storage"))).toBe(false);
  });
});
