import { NextRequest, NextResponse } from "next/server";
import { env } from "@/lib/env";
import { extractBearerOrHeaderToken } from "@/lib/internal-auth";
import { evaluateCurrentOpsPreflight, type PreflightTarget } from "@/lib/ops-preflight";
import { applyRateLimitHeaders, createRateLimitExceededResponse, enforceRouteRateLimit } from "@/lib/rate-limit";

function parseTarget(value: string | null): PreflightTarget {
  return value === "staging" ? "staging" : "production";
}

export async function GET(request: NextRequest) {
  const route = "/api/internal/ops/preflight";
  const rateGate = await enforceRouteRateLimit({
    request,
    route,
    policy: { limit: 20, windowMs: 60_000, cooldownMs: 60_000 },
  });
  if (!rateGate.ok) {
    return createRateLimitExceededResponse(route, rateGate.headers);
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

  const target = parseTarget(request.nextUrl.searchParams.get("target"));
  const snapshot = evaluateCurrentOpsPreflight(target);

  return applyRateLimitHeaders(
    NextResponse.json({
      ok: true,
      snapshot,
    }),
    rateGate.headers,
  );
}
