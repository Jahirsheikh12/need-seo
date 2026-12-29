import { env } from "@/lib/env";
import { defaultAiModel, isSupportedAiProvider, normalizeAiProvider } from "@/lib/ai/provider";

export type PreflightTarget = "production" | "staging";
export type PreflightStatus = "pass" | "warn" | "fail";

export interface PreflightCheck {
  key: string;
  status: PreflightStatus;
  required: boolean;
  message: string;
  hint?: string;
}

export interface PreflightSnapshot {
  ok: boolean;
  target: PreflightTarget;
  generatedAt: number;
  summary: {
    pass: number;
    warn: number;
    fail: number;
  };
  blockers: string[];
  checks: PreflightCheck[];
}

export interface PreflightConfig {
  appUrl?: string;
  databaseUrl?: string;
  resendApiKey?: string;
  emailFrom?: string;
  googleClientId?: string;
  googleClientSecret?: string;
  aiProvider?: string;
  aiModel?: string;
  openAiApiKey?: string;
  openAiModel?: string;
  openRouterApiKey?: string;
  openRouterModel?: string;
  openRouterSiteUrl?: string;
  openRouterAppName?: string;
  pagespeedApiKey?: string;
  billingMode?: string;
  dodoApiKey?: string;
  dodoEnvironment?: string;
  dodoWebhookKey?: string;
  dodoProProductId?: string;
  dodoAiProductId?: string;
  billingReconcileToken?: string;
  cronSecret?: string;
  r2AccountId?: string;
  r2AccessKeyId?: string;
  r2SecretAccessKey?: string;
  r2Bucket?: string;
  r2PublicBaseUrl?: string;
  betterAuthSecret?: string;
  opsAlertWebhookUrl?: string;
}

function hasValue(value: string | undefined): boolean {
  return Boolean(value && value.trim().length > 0);
}

export function isSecureAuthSecret(secret: string | undefined): boolean {
  if (!hasValue(secret)) return false;
  const normalized = secret?.trim() ?? "";
  if (normalized.length < 32) return false;
  return !["change-me-in-production", "changeme", "secret", "password"].includes(normalized.toLowerCase());
}

function parseUrl(value: string | undefined): URL | null {
  if (!hasValue(value)) return null;
  try {
    return new URL(value as string);
  } catch {
    return null;
  }
}

function makeCheck(
  key: string,
  status: PreflightStatus,
  required: boolean,
  message: string,
  hint?: string,
): PreflightCheck {
  return { key, status, required, message, hint };
}

export function evaluateOpsPreflight(
  config: PreflightConfig,
  target: PreflightTarget = "production",
  generatedAt = Date.now(),
): PreflightSnapshot {
  const checks: PreflightCheck[] = [];
  const add = (check: PreflightCheck) => checks.push(check);
  const hardRequired = target === "production";

  const appUrl = parseUrl(config.appUrl);
  if (!appUrl) {
    add(makeCheck("app_url", "fail", true, "NEXT_PUBLIC_APP_URL is missing or invalid.", "Set full public app URL."));
  } else if (hardRequired && appUrl.protocol !== "https:") {
    add(makeCheck("app_url_https", "fail", true, "Production target requires HTTPS app URL.", "Use https://<domain>."));
  } else {
    add(makeCheck("app_url", "pass", true, "Application URL is configured."));
  }

  add(
    isSecureAuthSecret(config.betterAuthSecret)
      ? makeCheck("better_auth_secret", "pass", true, "BETTER_AUTH_SECRET looks strong.")
      : makeCheck(
          "better_auth_secret",
          "fail",
          true,
          "BETTER_AUTH_SECRET is missing or weak.",
          "Use a random 32+ character secret.",
        ),
  );

  add(
    hasValue(config.databaseUrl)
      ? makeCheck("database_url", "pass", true, "Postgres is configured.")
      : makeCheck("database_url", "fail", true, "DATABASE_URL is missing.", "Set the Postgres connection string."),
  );

  add(
    hasValue(config.resendApiKey) && hasValue(config.emailFrom)
      ? makeCheck("email", "pass", hardRequired, "Email sending is configured.")
      : makeCheck(
          "email",
          hardRequired ? "fail" : "warn",
          hardRequired,
          "RESEND_API_KEY or EMAIL_FROM is missing.",
          "New accounts can't confirm their email address without them.",
        ),
  );

  add(
    hasValue(config.googleClientId) && hasValue(config.googleClientSecret)
      ? makeCheck("google_sign_in", "pass", false, "Google sign-in is configured.")
      : makeCheck(
          "google_sign_in",
          "warn",
          false,
          "GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET is missing.",
          "The Google button stays hidden without them.",
        ),
  );

  const aiProvider = normalizeAiProvider(config.aiProvider);
  if (hasValue(config.aiProvider) && !isSupportedAiProvider(config.aiProvider)) {
    add(
      makeCheck(
        "ai_provider",
        "fail",
        true,
        `Unsupported AI_PROVIDER: ${config.aiProvider}.`,
        "Use 'openai' or 'openrouter'.",
      ),
    );
  } else {
    add(makeCheck("ai_provider", "pass", true, `AI provider is set to ${aiProvider}.`));
  }

  const resolvedModel = config.aiModel || (aiProvider === "openrouter" ? config.openRouterModel : config.openAiModel);
  add(makeCheck("ai_model", "pass", false, `AI model resolved to ${resolvedModel || defaultAiModel(aiProvider)}.`));

  if (aiProvider === "openrouter") {
    add(
      hasValue(config.openRouterApiKey)
        ? makeCheck("openrouter_api_key", "pass", hardRequired, "OpenRouter API key is configured.")
        : makeCheck(
            "openrouter_api_key",
            hardRequired ? "fail" : "warn",
            hardRequired,
            "OPENROUTER_API_KEY is missing.",
            "Required when AI_PROVIDER=openrouter.",
          ),
    );
    add(
      hasValue(config.openRouterSiteUrl)
        ? makeCheck("openrouter_site_url", "pass", false, "OpenRouter site URL is configured.")
        : makeCheck(
            "openrouter_site_url",
            "warn",
            false,
            "OPENROUTER_SITE_URL is missing.",
            "Recommended to send HTTP-Referer for OpenRouter app attribution.",
          ),
    );
    add(
      hasValue(config.openRouterAppName)
        ? makeCheck("openrouter_app_name", "pass", false, "OpenRouter app name is configured.")
        : makeCheck(
            "openrouter_app_name",
            "warn",
            false,
            "OPENROUTER_APP_NAME is missing.",
            "Recommended to send X-Title for OpenRouter app attribution.",
          ),
    );
  } else {
    add(
      hasValue(config.openAiApiKey)
        ? makeCheck("openai_api_key", "pass", hardRequired, "OpenAI API key is configured.")
        : makeCheck(
            "openai_api_key",
            hardRequired ? "fail" : "warn",
            hardRequired,
            "OPENAI_API_KEY is missing.",
            "Required when AI_PROVIDER=openai.",
          ),
    );
  }

  const billingMode = (config.billingMode ?? "mock").toLowerCase();
  if (billingMode !== "mock" && billingMode !== "live") {
    add(makeCheck("billing_mode", "fail", true, `Unsupported BILLING_MODE: ${billingMode}.`, "Use 'mock' or 'live'."));
  } else if (billingMode === "mock") {
    add(
      makeCheck(
        "billing_mode",
        hardRequired ? "warn" : "pass",
        true,
        "Billing is running in mock mode.",
        "Use BILLING_MODE=live before production launch.",
      ),
    );
  } else {
    add(makeCheck("billing_mode", "pass", true, "Billing mode is live."));
  }

  if (billingMode === "live") {
    add(
      hasValue(config.dodoApiKey)
        ? makeCheck("dodo_api_key", "pass", true, "Dodo API key is configured.")
        : makeCheck("dodo_api_key", "fail", true, "DODO_PAYMENTS_API_KEY is missing."),
    );
    add(
      hasValue(config.dodoWebhookKey)
        ? makeCheck("dodo_webhook_key", "pass", true, "Dodo webhook secret is configured.")
        : makeCheck("dodo_webhook_key", "fail", true, "DODO_PAYMENTS_WEBHOOK_KEY is missing."),
    );
    add(
      hasValue(config.dodoProProductId)
        ? makeCheck("dodo_pro_product", "pass", true, "Pro product mapping is configured.")
        : makeCheck("dodo_pro_product", "fail", true, "DODO_PRO_PRODUCT_ID is missing."),
    );
    add(
      hasValue(config.dodoAiProductId)
        ? makeCheck("dodo_ai_product", "pass", true, "AI product mapping is configured.")
        : makeCheck("dodo_ai_product", "fail", true, "DODO_AI_PRODUCT_ID is missing."),
    );
    add(
      config.dodoEnvironment === "live_mode"
        ? makeCheck("dodo_environment", "pass", true, "Dodo environment is live_mode.")
        : makeCheck(
            "dodo_environment",
            "fail",
            true,
            "DODO_PAYMENTS_ENVIRONMENT must be live_mode when BILLING_MODE=live.",
          ),
    );
  }

  add(
    hasValue(config.billingReconcileToken)
      ? makeCheck("billing_reconcile_token", "pass", true, "Internal billing reconcile token is configured.")
      : makeCheck(
          "billing_reconcile_token",
          "fail",
          true,
          "BILLING_RECONCILE_TOKEN is missing.",
          "Required for protected internal ops endpoints.",
        ),
  );
  add(
    hasValue(config.cronSecret)
      ? makeCheck("cron_secret", "pass", true, "Cron secret is configured.")
      : makeCheck("cron_secret", "fail", true, "CRON_SECRET is missing.", "Required for Vercel cron handlers."),
  );

  if (hasValue(config.billingReconcileToken) && hasValue(config.cronSecret)) {
    add(
      config.billingReconcileToken !== config.cronSecret
        ? makeCheck("internal_tokens_unique", "pass", true, "Internal tokens are distinct.")
        : makeCheck(
            "internal_tokens_unique",
            "fail",
            true,
            "CRON_SECRET and BILLING_RECONCILE_TOKEN must be different.",
            "Rotate one of the secrets to a unique value.",
          ),
    );
  }

  const r2Configured =
    hasValue(config.r2AccountId) &&
    hasValue(config.r2AccessKeyId) &&
    hasValue(config.r2SecretAccessKey) &&
    hasValue(config.r2Bucket);
  if (r2Configured) {
    add(makeCheck("r2_storage", "pass", false, "R2 export storage credentials are configured."));
  } else {
    add(
      makeCheck(
        "r2_storage",
        "warn",
        false,
        "R2 storage credentials are incomplete.",
        "Optional. Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_BUCKET only if you want durable export artifacts.",
      ),
    );
  }

  add(
    hasValue(config.r2PublicBaseUrl)
      ? makeCheck("r2_public_base_url", "pass", false, "R2 public base URL is configured.")
      : makeCheck(
          "r2_public_base_url",
          "warn",
          false,
          "R2 public base URL is not set.",
          "Recommended for stable export link generation.",
        ),
  );

  add(
    hasValue(config.pagespeedApiKey)
      ? makeCheck("pagespeed_api_key", "pass", false, "Google PSI key is configured.")
      : makeCheck(
          "pagespeed_api_key",
          "warn",
          false,
          "GOOGLE_PAGESPEED_API_KEY is missing.",
          "Without it, vitals enrichment may be partial.",
        ),
  );

  add(
    hasValue(config.opsAlertWebhookUrl)
      ? makeCheck("ops_alert_webhook", "pass", false, "Ops alert webhook is configured.")
      : makeCheck(
          "ops_alert_webhook",
          "warn",
          false,
          "OPS_ALERT_WEBHOOK_URL is missing.",
          "Recommended to receive automatic incident alerts.",
        ),
  );

  const summary = checks.reduce(
    (acc, check) => {
      acc[check.status] += 1;
      return acc;
    },
    { pass: 0, warn: 0, fail: 0 },
  );

  const blockers = checks
    .filter((check) => check.status === "fail")
    .map((check) => `${check.key}: ${check.message}`);

  return {
    ok: blockers.length === 0,
    target,
    generatedAt,
    summary,
    blockers,
    checks,
  };
}

export function evaluateCurrentOpsPreflight(target: PreflightTarget = "production"): PreflightSnapshot {
  return evaluateOpsPreflight(
    {
      appUrl: env.appUrl,
      databaseUrl: env.databaseUrl,
      resendApiKey: env.resendApiKey,
      emailFrom: env.emailFrom,
      googleClientId: env.googleClientId,
      googleClientSecret: env.googleClientSecret,
      aiProvider: env.aiProvider,
      aiModel: env.aiModel,
      openAiApiKey: env.openAiApiKey,
      openAiModel: env.openAiModel,
      openRouterApiKey: env.openRouterApiKey,
      openRouterModel: env.openRouterModel,
      openRouterSiteUrl: env.openRouterSiteUrl,
      openRouterAppName: env.openRouterAppName,
      pagespeedApiKey: env.pagespeedApiKey,
      billingMode: env.billingMode,
      dodoApiKey: env.dodoApiKey,
      dodoEnvironment: env.dodoEnvironment,
      dodoWebhookKey: env.dodoWebhookKey,
      dodoProProductId: env.dodoProProductId,
      dodoAiProductId: env.dodoAiProductId,
      billingReconcileToken: env.billingReconcileToken,
      cronSecret: env.cronSecret,
      r2AccountId: env.r2AccountId,
      r2AccessKeyId: env.r2AccessKeyId,
      r2SecretAccessKey: env.r2SecretAccessKey,
      r2Bucket: env.r2Bucket,
      r2PublicBaseUrl: env.r2PublicBaseUrl,
      betterAuthSecret: process.env.BETTER_AUTH_SECRET,
      opsAlertWebhookUrl: env.opsAlertWebhookUrl,
    },
    target,
  );
}
