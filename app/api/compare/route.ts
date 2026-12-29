import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { createAsyncJob, enqueueAsyncJob } from "@/lib/async-jobs";
import { beginIdempotentRequest, commitIdempotentRequest } from "@/lib/idempotency";
import { recordOpsEvent } from "@/lib/observability";
import { PLAN_LIMITS } from "@/lib/plans";
import { applyRateLimitHeaders, createRateLimitExceededResponse, enforceRouteRateLimit } from "@/lib/rate-limit";
import { runAudit } from "@/lib/seo/engine";
import { resolveRequestIdentity, setAnonymousIdentityCookie } from "@/lib/request-identity";
import { getOrCreateUser, saveCompareJob, saveScan } from "@/lib/store";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as { urls?: string[]; async?: boolean };
  const urls = (body.urls ?? []).map((url) => url.trim()).filter(Boolean);
  if (urls.length < 2) {
    return NextResponse.json({ error: "At least 2 URLs are required" }, { status: 400 });
  }

  const identity = await resolveRequestIdentity(request);
  const userId = identity.userId;
  const route = "/api/compare";

  const idempotency = await beginIdempotentRequest({
    request,
    route,
    userId,
    payload: { urls },
  });
  if (idempotency.conflictResponse) {
    setAnonymousIdentityCookie(idempotency.conflictResponse, identity);
    return idempotency.conflictResponse;
  }
  if (idempotency.replayResponse) {
    await recordOpsEvent({ route, event: "idempotency_replay", userId, metadata: { operation: "compare" } });
    setAnonymousIdentityCookie(idempotency.replayResponse, identity);
    return idempotency.replayResponse;
  }

  const rateGate = await enforceRouteRateLimit({
    request,
    route,
    policy: { limit: 10, windowMs: 60_000, cooldownMs: 120_000 },
    userId: identity.shouldSetAnonymousCookie ? undefined : userId,
  });
  if (!rateGate.ok) {
    const denied = createRateLimitExceededResponse(route, rateGate.headers);
    setAnonymousIdentityCookie(denied, identity);
    return denied;
  }

  const user = await getOrCreateUser(userId);
  const targetUrls = urls.slice(0, PLAN_LIMITS[user.plan].compareMaxUrls);

  if (body.async === true) {
    const job = createAsyncJob({
      userId,
      type: "COMPARE",
      payload: { urls: targetUrls },
    });
    await enqueueAsyncJob(job);
    await recordOpsEvent({ route, event: "compare_queued", userId, metadata: { jobId: job.id, urls: targetUrls.length } });

    const payload = {
      async: true,
      jobId: job.id,
      status: job.status,
      pollUrl: `/api/jobs/${job.id}`,
    };
    await commitIdempotentRequest({
      route,
      userId,
      key: idempotency.key,
      payloadHash: idempotency.payloadHash,
      statusCode: 202,
      responseBody: payload,
    });

    const accepted = NextResponse.json(payload, { status: 202 });
    applyRateLimitHeaders(accepted, rateGate.headers);
    setAnonymousIdentityCookie(accepted, identity);
    return accepted;
  }

  await recordOpsEvent({ route, event: "compare_started", userId, metadata: { urls: targetUrls.length } });

  const jobId = randomUUID();
  const settled = await Promise.allSettled(targetUrls.map((url) => runAudit(url, userId)));
  const reports = settled
    .filter((result): result is PromiseFulfilledResult<Awaited<ReturnType<typeof runAudit>>> => result.status === "fulfilled")
    .map((result) => result.value);
  const failedUrls = settled
    .map((result, index) => ({ result, url: targetUrls[index] }))
    .filter((item) => item.result.status === "rejected")
    .map((item) => item.url);

  if (reports.length < 2) {
    await saveCompareJob({
      id: jobId,
      userId,
      urls: targetUrls,
      scanIds: reports.map((report) => report.scanId),
      status: "FAILED",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });

    const failed = NextResponse.json(
      {
        error: "Unable to compare because fewer than 2 URLs were successfully scanned.",
        jobId,
        failedUrls,
      },
      { status: 422 },
    );
    applyRateLimitHeaders(failed, rateGate.headers);
    setAnonymousIdentityCookie(failed, identity);
    await recordOpsEvent({
      route,
      event: "compare_failed",
      level: "warn",
      userId,
      metadata: { jobId, reason: "fewer_than_two_successes", failedUrls: failedUrls.length },
    });
    return failed;
  }

  for (const report of reports) {
    await saveScan(report);
  }

  const sorted = [...reports].sort((a, b) => b.overallScore - a.overallScore);
  const compareStatus = failedUrls.length === 0 ? "COMPLETED" : "PARTIAL";

  await saveCompareJob({
    id: jobId,
    userId,
    urls: targetUrls,
    scanIds: reports.map((report) => report.scanId),
    status: compareStatus,
    winnerScanId: sorted[0]?.scanId,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  });

  const payload = {
    jobId,
    status: compareStatus,
    failedUrls,
    winner: sorted[0]
      ? {
          scanId: sorted[0].scanId,
          url: sorted[0].normalizedUrl,
          score: sorted[0].overallScore,
        }
      : null,
    comparisons: reports.map((report) => ({
      scanId: report.scanId,
      url: report.normalizedUrl,
      score: report.overallScore,
      critical: report.summary.critical,
      warnings: report.summary.warnings,
    })),
  };

  await commitIdempotentRequest({
    route,
    userId,
    key: idempotency.key,
    payloadHash: idempotency.payloadHash,
    statusCode: 200,
    responseBody: payload,
  });

  const response = NextResponse.json(payload);

  await recordOpsEvent({
    route,
    event: "compare_completed",
    userId,
    metadata: { jobId, status: compareStatus, failedUrls: failedUrls.length },
  });

  applyRateLimitHeaders(response, rateGate.headers);
  setAnonymousIdentityCookie(response, identity);

  return response;
}
