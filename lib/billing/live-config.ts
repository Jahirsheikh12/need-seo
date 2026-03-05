import { env } from "@/lib/env";

type LiveBillingGuardOptions = {
  requireWebhookKey?: boolean;
  requireProductIds?: boolean;
};

type LiveBillingEnv = {
  dodoApiKey?: string;
  dodoEnvironment?: string;
  dodoWebhookKey?: string;
  dodoProProductId?: string;
  dodoAiProductId?: string;
};

export function liveBillingConfigErrors(
  options: LiveBillingGuardOptions = {},
  config: LiveBillingEnv = env,
): string[] {
  const errors: string[] = [];

  if (!config.dodoApiKey) {
    errors.push("DODO_PAYMENTS_API_KEY is required.");
  }
  if (config.dodoEnvironment !== "live_mode") {
    errors.push("DODO_PAYMENTS_ENVIRONMENT must be live_mode when BILLING_MODE=live.");
  }
  if (options.requireWebhookKey && !config.dodoWebhookKey) {
    errors.push("DODO_PAYMENTS_WEBHOOK_KEY is required for live webhook verification.");
  }
  if (options.requireProductIds) {
    if (!config.dodoProProductId) {
      errors.push("DODO_PRO_PRODUCT_ID is required for live checkout.");
    }
    if (!config.dodoAiProductId) {
      errors.push("DODO_AI_PRODUCT_ID is required for live checkout.");
    }
  }

  return errors;
}
