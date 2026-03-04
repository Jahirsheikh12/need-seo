export const env = {
  appUrl: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
  pagespeedApiKey: process.env.GOOGLE_PAGESPEED_API_KEY,
  openAiApiKey: process.env.OPENAI_API_KEY,
  dodoWebhookSecret: process.env.DODO_WEBHOOK_SECRET,
  billingMode: process.env.BILLING_MODE ?? "mock",
  r2AccountId: process.env.R2_ACCOUNT_ID,
  r2AccessKeyId: process.env.R2_ACCESS_KEY_ID,
  r2SecretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
  r2Bucket: process.env.R2_BUCKET,
  r2PublicBaseUrl: process.env.R2_PUBLIC_BASE_URL,
  r2Region: process.env.R2_REGION ?? "auto",
};
