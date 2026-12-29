import { NextRequest, NextResponse } from "next/server";
import { runNextJob } from "@/lib/async-jobs";
import { now } from "@/lib/core/time";
import { env } from "@/lib/env";
import { extractBearerOrHeaderToken } from "@/lib/internal-auth";
import { applyRateLimitHeaders, createRateLimitExceededResponse, enforceRouteRateLimit } from "@/lib/rate-limit";

/** Runs the job named in `job`, or every job that is due up to `limit`. Called by worker.mjs. */
export async function GET(request: NextRequest) {
  const route = "/api/internal/jobs/process";
  const secret = env.cronSecret ?? env.billingReconcileToken;
  const token = extractBearerOrHeaderToken(request, "x-cron-secret");

  // Only strangers are rate limited: a busy queue calls this often
  if (!secret || token !== secret) {
    const rateGate = await enforceRouteRateLimit({
      request,
      route,
      policy: { limit: 30, windowMs: 60_000, cooldownMs: 60_000 },
    });
    if (!rateGate.ok) return createRateLimitExceededResponse(route, rateGate.headers);
    return applyRateLimitHeaders(
      secret
        ? NextResponse.json({ error: "Unauthorized" }, { status: 401 })
        : NextResponse.json({ error: "CRON_SECRET or BILLING_RECONCILE_TOKEN is not configured." }, { status: 503 }),
      rateGate.headers,
    );
  }

  const jobId = request.nextUrl.searchParams.get("job") ?? undefined;
  const limitParam = Number.parseInt(request.nextUrl.searchParams.get("limit") ?? "10", 10);
  const limit = jobId ? 1 : Number.isFinite(limitParam) ? Math.min(Math.max(limitParam, 1), 50) : 10;

  const counts = { processed: 0, completed: 0, retried: 0, failed: 0 };
  while (counts.processed < limit) {
    const outcome = await runNextJob(route, jobId);
    if (!outcome) break;
    counts.processed += 1;
    counts[outcome] += 1;
  }

  return NextResponse.json({ ok: true, ...counts, triggeredAt: now() });
}
