import { NextRequest, NextResponse } from "next/server";
import { reconcileAllEntitlementsWithOptions, reconcileUserEntitlementWithOptions } from "@/lib/billing/reconciliation";
import { liveBillingConfigErrors } from "@/lib/billing/live-config";
import { env } from "@/lib/env";
import { extractBearerOrHeaderToken } from "@/lib/internal-auth";
import { applyRateLimitHeaders, createRateLimitExceededResponse, enforceRouteRateLimit } from "@/lib/rate-limit";

function asBoolean(value: unknown, fallback: boolean): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (normalized === "true") return true;
    if (normalized === "false") return false;
  }
  return fallback;
}

export async function POST(request: NextRequest) {
  const rateGate = await enforceRouteRateLimit({
    request,
    route: "/api/internal/billing/reconcile",
    policy: { limit: 12, windowMs: 60_000, cooldownMs: 120_000 },
  });
  if (!rateGate.ok) {
    return createRateLimitExceededResponse("/api/internal/billing/reconcile", rateGate.headers);
  }

  if (!env.billingReconcileToken) {
    return applyRateLimitHeaders(
      NextResponse.json({ error: "BILLING_RECONCILE_TOKEN is not configured." }, { status: 503 }),
      rateGate.headers,
    );
  }

  const token = extractBearerOrHeaderToken(request, "x-reconcile-token");
  if (!token || token !== env.billingReconcileToken) {
    return applyRateLimitHeaders(NextResponse.json({ error: "Unauthorized" }, { status: 401 }), rateGate.headers);
  }

  const body = (await request.json().catch(() => ({}))) as {
    userId?: string;
    refreshProvider?: boolean | string;
    dryRun?: boolean | string;
  };
  const refreshProvider = asBoolean(body.refreshProvider, true);
  const dryRun = asBoolean(body.dryRun, false);

  if (refreshProvider && env.billingMode === "live") {
    const configErrors = liveBillingConfigErrors({ requireWebhookKey: false });
    if (configErrors.length > 0) {
      return applyRateLimitHeaders(
        NextResponse.json({ error: "Live billing is misconfigured.", details: configErrors }, { status: 503 }),
        rateGate.headers,
      );
    }
  }

  if (body.userId) {
    const result = await reconcileUserEntitlementWithOptions(body.userId, { refreshProvider, dryRun });
    return applyRateLimitHeaders(
      NextResponse.json({
        ok: true,
        scope: "user",
        checked: 1,
        changed: result.changed ? 1 : 0,
        dryRun,
        refreshProvider,
        userId: body.userId,
        expectedPlan: result.expectedPlan,
        currentPlan: result.user.plan,
      }),
      rateGate.headers,
    );
  }

  const result = await reconcileAllEntitlementsWithOptions({ refreshProvider, dryRun });
  return applyRateLimitHeaders(
    NextResponse.json({
      ok: true,
      scope: "all",
      dryRun,
      refreshProvider,
      checked: result.checked,
      changed: result.changed,
      synced: result.synced,
      syncFailed: result.syncFailed,
      syncErrors: result.syncErrors,
    }),
    rateGate.headers,
  );
}
