import { NextRequest, NextResponse } from "next/server";
import { env } from "@/lib/env";
import { extractBearerOrHeaderToken } from "@/lib/internal-auth";
import { evaluateOpsHealth } from "@/lib/ops-health";
import { applyRateLimitHeaders, createRateLimitExceededResponse, enforceRouteRateLimit } from "@/lib/rate-limit";
import { listAsyncJobs, listRecentOpsEvents } from "@/lib/store";

export async function GET(request: NextRequest) {
  const route = "/api/internal/ops/health";
  const rateGate = await enforceRouteRateLimit({
    request,
    route,
    policy: { limit: 30, windowMs: 60_000, cooldownMs: 60_000 },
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

  const limitParam = Number.parseInt(request.nextUrl.searchParams.get("limit") ?? "1000", 10);
  const limit = Number.isFinite(limitParam) ? Math.min(Math.max(limitParam, 100), 5000) : 1000;
  const events = await listRecentOpsEvents({ limit });
  const jobs = await listAsyncJobs(limit);

  const snapshot = evaluateOpsHealth(events, jobs, env.opsWindowMinutes, {
    minEventsForAlert: env.opsMinEventsForAlert,
    errorRateThreshold: env.opsErrorRateThreshold,
    queueBacklogThreshold: env.opsQueueBacklogThreshold,
    failedJobsThreshold: env.opsFailedJobsThreshold,
  });

  return applyRateLimitHeaders(
    NextResponse.json({
      ok: true,
      snapshot,
    }),
    rateGate.headers,
  );
}
