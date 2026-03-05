import { NextRequest, NextResponse } from "next/server";
import { executeAsyncJob, nextRetryTime } from "@/lib/async-jobs";
import { now } from "@/lib/core/time";
import { env } from "@/lib/env";
import { recordOpsEvent } from "@/lib/observability";
import { applyRateLimitHeaders, createRateLimitExceededResponse, enforceRouteRateLimit } from "@/lib/rate-limit";
import { listReadyAsyncJobs, saveAsyncJob } from "@/lib/store";

function requestToken(request: NextRequest): string | undefined {
  const headerValue = request.headers.get("x-cron-secret") ?? request.headers.get("authorization") ?? "";
  if (!headerValue) return undefined;
  if (headerValue.toLowerCase().startsWith("bearer ")) {
    return headerValue.slice(7).trim() || undefined;
  }
  return headerValue.trim() || undefined;
}

export async function GET(request: NextRequest) {
  const route = "/api/internal/jobs/process";
  const rateGate = await enforceRouteRateLimit({
    request,
    route,
    policy: { limit: 30, windowMs: 60_000, cooldownMs: 60_000 },
  });
  if (!rateGate.ok) {
    return createRateLimitExceededResponse(route, rateGate.headers);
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

  const limitParam = Number.parseInt(request.nextUrl.searchParams.get("limit") ?? "10", 10);
  const limit = Number.isFinite(limitParam) ? Math.min(Math.max(limitParam, 1), 50) : 10;
  const readyJobs = await listReadyAsyncJobs(now(), limit);

  let completed = 0;
  let failed = 0;
  let retried = 0;

  for (const job of readyJobs) {
    const running = {
      ...job,
      status: "RUNNING" as const,
      attempts: job.attempts + 1,
      startedAt: now(),
      updatedAt: now(),
      lastError: undefined,
    };
    await saveAsyncJob(running);

    try {
      await recordOpsEvent({
        route,
        event: "job_started",
        metadata: { jobId: running.id, type: running.type, attempt: running.attempts },
      });
      const output = await executeAsyncJob(running);
      await saveAsyncJob({
        ...running,
        status: "COMPLETED",
        outputJson: JSON.stringify(output),
        completedAt: now(),
        updatedAt: now(),
        nextRunAt: now(),
      });
      completed += 1;
      await recordOpsEvent({
        route,
        event: "job_completed",
        metadata: { jobId: running.id, type: running.type, attempt: running.attempts },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown job error";
      const shouldRetry = running.attempts < running.maxAttempts;

      await saveAsyncJob({
        ...running,
        status: shouldRetry ? "RETRY" : "FAILED",
        nextRunAt: shouldRetry ? nextRetryTime(running.attempts) : now(),
        lastError: message,
        updatedAt: now(),
        completedAt: shouldRetry ? undefined : now(),
      });

      if (shouldRetry) retried += 1;
      else failed += 1;

      await recordOpsEvent({
        route,
        event: shouldRetry ? "job_retry_scheduled" : "job_failed",
        level: shouldRetry ? "warn" : "error",
        metadata: {
          jobId: running.id,
          type: running.type,
          attempt: running.attempts,
          maxAttempts: running.maxAttempts,
          message,
        },
      });
    }
  }

  return applyRateLimitHeaders(
    NextResponse.json({
      ok: true,
      processed: readyJobs.length,
      completed,
      retried,
      failed,
      triggeredAt: now(),
    }),
    rateGate.headers,
  );
}
