function intFromEnv(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function floatFromEnv(value: string | undefined, fallback: number): number {
  const parsed = Number.parseFloat(value ?? "");
  return Number.isFinite(parsed) ? parsed : fallback;
}

export const env = {
  appUrl: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
  databaseUrl: process.env.DATABASE_URL,
  resendApiKey: process.env.RESEND_API_KEY,
  emailFrom: process.env.EMAIL_FROM,
  googleClientId: process.env.GOOGLE_CLIENT_ID,
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET,
  pagespeedApiKey: process.env.GOOGLE_PAGESPEED_API_KEY,
  aiProvider: process.env.AI_PROVIDER ?? "openai",
  aiModel: process.env.AI_MODEL,
  openAiApiKey: process.env.OPENAI_API_KEY,
  openAiModel: process.env.OPENAI_MODEL,
  openRouterApiKey: process.env.OPENROUTER_API_KEY,
  openRouterModel: process.env.OPENROUTER_MODEL,
  openRouterSiteUrl: process.env.OPENROUTER_SITE_URL,
  openRouterAppName: process.env.OPENROUTER_APP_NAME,
  billingMode: process.env.BILLING_MODE ?? "mock",
  dodoApiKey: process.env.DODO_PAYMENTS_API_KEY,
  dodoEnvironment: (process.env.DODO_PAYMENTS_ENVIRONMENT as "test_mode" | "live_mode" | undefined) ?? "test_mode",
  dodoWebhookKey: process.env.DODO_PAYMENTS_WEBHOOK_KEY,
  dodoProProductId: process.env.DODO_PRO_PRODUCT_ID,
  dodoAiProductId: process.env.DODO_AI_PRODUCT_ID,
  billingReconcileToken: process.env.BILLING_RECONCILE_TOKEN,
  cronSecret: process.env.CRON_SECRET,
  r2AccountId: process.env.R2_ACCOUNT_ID,
  r2AccessKeyId: process.env.R2_ACCESS_KEY_ID,
  r2SecretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
  r2Bucket: process.env.R2_BUCKET,
  r2PublicBaseUrl: process.env.R2_PUBLIC_BASE_URL,
  r2Region: process.env.R2_REGION ?? "auto",
  opsAlertWebhookUrl: process.env.OPS_ALERT_WEBHOOK_URL,
  opsWindowMinutes: intFromEnv(process.env.OPS_WINDOW_MINUTES, 30),
  opsMinEventsForAlert: intFromEnv(process.env.OPS_MIN_EVENTS_FOR_ALERT, 20),
  opsErrorRateThreshold: floatFromEnv(process.env.OPS_ERROR_RATE_THRESHOLD, 0.05),
  opsQueueBacklogThreshold: intFromEnv(process.env.OPS_QUEUE_BACKLOG_THRESHOLD, 50),
  opsFailedJobsThreshold: intFromEnv(process.env.OPS_FAILED_JOBS_THRESHOLD, 10),
};
