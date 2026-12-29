import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { createAsyncJob, enqueueAsyncJob } from "@/lib/async-jobs";
import { beginIdempotentRequest, commitIdempotentRequest } from "@/lib/idempotency";
import { recordOpsEvent } from "@/lib/observability";
import { PLAN_LIMITS } from "@/lib/plans";
import { applyRateLimitHeaders, createRateLimitExceededResponse, enforceRouteRateLimit } from "@/lib/rate-limit";
import { runAudit } from "@/lib/seo/engine";
import { resolveRequestIdentity, setAnonymousIdentityCookie } from "@/lib/request-identity";
import { getOrCreateUser, getUsage, reserveUsage, saveBulkJob, saveScan } from "@/lib/store";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as { urls?: string[]; async?: boolean };
  const urls = (body.urls ?? []).map((url) => url.trim()).filter(Boolean);
  if (!urls.length) {
    return NextResponse.json({ error: "At least one URL is required" }, { status: 400 });
  }

  const identity = await resolveRequestIdentity(request);
  const userId = identity.userId;
  const route = "/api/bulk-scan";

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
    await recordOpsEvent({ route, event: "idempotency_replay", userId, metadata: { operation: "bulk-scan" } });
    setAnonymousIdentityCookie(idempotency.replayResponse, identity);
    return idempotency.replayResponse;
  }

  const rateGate = await enforceRouteRateLimit({
    request,
    route,
    policy: { limit: 8, windowMs: 60_000, cooldownMs: 180_000 },
    userId: identity.shouldSetAnonymousCookie ? undefined : userId,
  });
  if (!rateGate.ok) {
    const denied = createRateLimitExceededResponse(route, rateGate.headers);
    setAnonymousIdentityCookie(denied, identity);
    return denied;
  }

  const user = await getOrCreateUser(userId);
  const maxUrls = PLAN_LIMITS[user.plan].bulkMaxUrls;
  const targetUrls = urls.slice(0, maxUrls);

  const reservation = await reserveUsage(userId, "bulk");
  let { usage } = reservation;
  if (!reservation.ok) {
    await recordOpsEvent({ route, event: "usage_denied", level: "warn", userId, metadata: { reason: reservation.reason } });
    const denied = NextResponse.json({ error: reservation.reason, usage }, { status: 429 });
    setAnonymousIdentityCookie(denied, identity);
    return denied;
  }

  if (body.async === true) {
    const job = createAsyncJob({
      userId,
      type: "BULK_SCAN",
      payload: { urls: targetUrls },
    });
    await enqueueAsyncJob(job);

    const payload = {
      async: true,
      jobId: job.id,
      status: job.status,
      pollUrl: `/api/jobs/${job.id}`,
      usage,
    };
    await commitIdempotentRequest({
      route,
      userId,
      key: idempotency.key,
      payloadHash: idempotency.payloadHash,
      statusCode: 202,
      responseBody: payload,
    });
    await recordOpsEvent({
      route,
      event: "bulk_scan_queued",
      userId,
      metadata: { jobId: job.id, urls: targetUrls.length },
    });

    const accepted = NextResponse.json(payload, { status: 202 });
    applyRateLimitHeaders(accepted, rateGate.headers);
    setAnonymousIdentityCookie(accepted, identity);
    return accepted;
  }

  await recordOpsEvent({ route, event: "bulk_scan_started", userId, metadata: { urls: targetUrls.length } });
  const jobId = randomUUID();
  const settled = await Promise.allSettled(targetUrls.map((url) => runAudit(url, userId)));
  const reports = settled
    .filter((result): result is PromiseFulfilledResult<Awaited<ReturnType<typeof runAudit>>> => result.status === "fulfilled")
    .map((result) => result.value);
  const failedUrls = settled
    .map((result, index) => ({ result, url: targetUrls[index] }))
    .filter((item) => item.result.status === "rejected")
    .map((item) => item.url);

  const bulkStatus = failedUrls.length === 0 ? "COMPLETED" : reports.length > 0 ? "PARTIAL" : "FAILED";
  try {
    for (const report of reports) {
      await saveScan(report);
    }
    await saveBulkJob({
      id: jobId,
      userId,
      urls: targetUrls,
      scanIds: reports.map((report) => report.scanId),
      status: bulkStatus,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      summary: {
        total: targetUrls.length,
        completed: reports.length,
        failed: failedUrls.length,
        partial: reports.filter((report) => report.status === "PARTIAL").length,
      },
    });
    if (bulkStatus === "FAILED") {
      // None of the pages could be audited, so it doesn't count
      await reservation.refund();
      usage = await getUsage(userId);
    }
  } catch (error) {
    await reservation.refund();
    throw error;
  }

  const payload = {
    jobId,
    status: bulkStatus,
    failedUrls,
    reports: reports.map((report) => ({
      scanId: report.scanId,
      url: report.normalizedUrl,
      overallScore: report.overallScore,
      status: report.status,
      summary: report.summary,
    })),
    usage,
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
    event: "bulk_scan_completed",
    userId,
    metadata: { jobId, status: bulkStatus, total: targetUrls.length, failed: failedUrls.length },
  });

  applyRateLimitHeaders(response, rateGate.headers);
  setAnonymousIdentityCookie(response, identity);

  return response;
}
