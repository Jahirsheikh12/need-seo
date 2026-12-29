import { NextRequest, NextResponse } from "next/server";
import { reconcileAllEntitlementsWithOptions } from "@/lib/billing/reconciliation";
import { liveBillingConfigErrors } from "@/lib/billing/live-config";
import { env } from "@/lib/env";
import { extractBearerOrHeaderToken } from "@/lib/internal-auth";
import { applyRateLimitHeaders, createRateLimitExceededResponse, enforceRouteRateLimit } from "@/lib/rate-limit";
import { deleteExpired } from "@/lib/store";

/** Every 6 hours: clears out expired records, then checks every plan against the billing provider. */
export async function GET(request: NextRequest) {
  const rateGate = await enforceRouteRateLimit({
    request,
    route: "/api/internal/billing/reconcile/cron",
    policy: { limit: 12, windowMs: 60_000, cooldownMs: 120_000 },
  });
  if (!rateGate.ok) {
    return createRateLimitExceededResponse("/api/internal/billing/reconcile/cron", rateGate.headers);
  }

  const secret = env.cronSecret ?? env.billingReconcileToken;
  if (!secret) {
    return applyRateLimitHeaders(
      NextResponse.json({ error: "CRON_SECRET or BILLING_RECONCILE_TOKEN is not configured." }, { status: 503 }),
      rateGate.headers,
    );
  }

  const token = extractBearerOrHeaderToken(request, "x-cron-secret");
  if (!token || token !== secret) {
    return applyRateLimitHeaders(NextResponse.json({ error: "Unauthorized" }, { status: 401 }), rateGate.headers);
  }

  await deleteExpired();

  if (env.billingMode === "live") {
    const configErrors = liveBillingConfigErrors({ requireWebhookKey: false });
    if (configErrors.length > 0) {
      return applyRateLimitHeaders(
        NextResponse.json({ error: "Live billing is misconfigured.", details: configErrors }, { status: 503 }),
        rateGate.headers,
      );
    }
  }

  const result = await reconcileAllEntitlementsWithOptions({ refreshProvider: true, dryRun: false });
  return applyRateLimitHeaders(
    NextResponse.json({
      ok: true,
      checked: result.checked,
      changed: result.changed,
      synced: result.synced,
      syncFailed: result.syncFailed,
      syncErrors: result.syncErrors,
      triggeredAt: Date.now(),
    }),
    rateGate.headers,
  );
}
