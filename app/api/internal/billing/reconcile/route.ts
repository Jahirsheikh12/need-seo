import { NextRequest, NextResponse } from "next/server";
import { reconcileAllEntitlements, reconcileUserEntitlementWithOptions } from "@/lib/billing/reconciliation";
import { env } from "@/lib/env";
import { applyRateLimitHeaders, createRateLimitExceededResponse, enforceRouteRateLimit } from "@/lib/rate-limit";

function requestToken(request: NextRequest): string | undefined {
  const headerValue = request.headers.get("x-reconcile-token") ?? request.headers.get("authorization") ?? "";
  if (!headerValue) return undefined;
  if (headerValue.toLowerCase().startsWith("bearer ")) {
    return headerValue.slice(7).trim() || undefined;
  }
  return headerValue.trim() || undefined;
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

  const token = requestToken(request);
  if (!token || token !== env.billingReconcileToken) {
    return applyRateLimitHeaders(NextResponse.json({ error: "Unauthorized" }, { status: 401 }), rateGate.headers);
  }

  const body = (await request.json().catch(() => ({}))) as { userId?: string; refreshProvider?: boolean };
  const refreshProvider = body.refreshProvider ?? true;

  if (body.userId) {
    const result = await reconcileUserEntitlementWithOptions(body.userId, { refreshProvider });
    return applyRateLimitHeaders(
      NextResponse.json({
        ok: true,
        scope: "user",
        checked: 1,
        changed: result.changed ? 1 : 0,
        refreshProvider,
        userId: body.userId,
        expectedPlan: result.expectedPlan,
        currentPlan: result.user.plan,
      }),
      rateGate.headers,
    );
  }

  const result = await reconcileAllEntitlements();
  return applyRateLimitHeaders(
    NextResponse.json({
      ok: true,
      scope: "all",
      checked: result.checked,
      changed: result.changed,
      synced: result.synced,
      syncFailed: result.syncFailed,
      syncErrors: result.syncErrors,
    }),
    rateGate.headers,
  );
}
