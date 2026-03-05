import { NextRequest, NextResponse } from "next/server";
import { reconcileAllEntitlements } from "@/lib/billing/reconciliation";
import { env } from "@/lib/env";
import { applyRateLimitHeaders, createRateLimitExceededResponse, enforceRouteRateLimit } from "@/lib/rate-limit";

function requestToken(request: NextRequest): string | undefined {
  const headerValue = request.headers.get("x-cron-secret") ?? request.headers.get("authorization") ?? "";
  if (!headerValue) return undefined;
  if (headerValue.toLowerCase().startsWith("bearer ")) {
    return headerValue.slice(7).trim() || undefined;
  }
  return headerValue.trim() || undefined;
}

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

  const token = requestToken(request);
  if (!token || token !== secret) {
    return applyRateLimitHeaders(NextResponse.json({ error: "Unauthorized" }, { status: 401 }), rateGate.headers);
  }

  const result = await reconcileAllEntitlements();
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
