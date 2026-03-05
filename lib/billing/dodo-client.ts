import DodoPayments from "dodopayments";
import { env } from "@/lib/env";

declare global {
  var __dodoClient: DodoPayments | undefined;
}

export function getDodoClient(): DodoPayments {
  if (!env.dodoApiKey) {
    throw new Error("DODO_PAYMENTS_API_KEY is required.");
  }

  if (!global.__dodoClient) {
    global.__dodoClient = new DodoPayments({
      bearerToken: env.dodoApiKey,
      environment: env.dodoEnvironment,
      webhookKey: env.dodoWebhookKey ?? null,
    });
  }

  return global.__dodoClient;
}
