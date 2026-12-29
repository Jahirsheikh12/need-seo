import { NextRequest, NextResponse } from "next/server";
import { createAsyncJob, enqueueAsyncJob } from "@/lib/async-jobs";
import type { AuditReport } from "@/lib/contracts";
import { beginIdempotentRequest, commitIdempotentRequest } from "@/lib/idempotency";
import { recordOpsEvent } from "@/lib/observability";
import { applyRateLimitHeaders, createRateLimitExceededResponse, enforceRouteRateLimit } from "@/lib/rate-limit";
import { runAudit } from "@/lib/seo/engine";
import { resolveRequestIdentity, setAnonymousIdentityCookie } from "@/lib/request-identity";
import { getUsage, reserveUsage, saveScan } from "@/lib/store";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as { url?: string; async?: boolean };
  const rawUrl = body.url?.trim();
  if (!rawUrl) {
    return NextResponse.json({ error: "URL is required" }, { status: 400 });
  }

  const identity = await resolveRequestIdentity(request);
  const userId = identity.userId;
  const route = "/api/scan";

  const idempotency = await beginIdempotentRequest({
    request,
    route,
    userId,
    payload: { url: rawUrl },
  });
  if (idempotency.conflictResponse) {
    setAnonymousIdentityCookie(idempotency.conflictResponse, identity);
    return idempotency.conflictResponse;
  }
  if (idempotency.replayResponse) {
    await recordOpsEvent({ route, event: "idempotency_replay", userId, metadata: { operation: "scan" } });
    setAnonymousIdentityCookie(idempotency.replayResponse, identity);
    return idempotency.replayResponse;
  }

  const rateGate = await enforceRouteRateLimit({
    request,
    route,
    policy: { limit: 20, windowMs: 60_000, cooldownMs: 120_000 },
    userId: identity.shouldSetAnonymousCookie ? undefined : userId,
  });
  if (!rateGate.ok) {
    const denied = createRateLimitExceededResponse(route, rateGate.headers);
    setAnonymousIdentityCookie(denied, identity);
    return denied;
  }

  const reservation = await reserveUsage(userId, "scan");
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
      type: "SCAN",
      payload: { url: rawUrl },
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
    await recordOpsEvent({ route, event: "scan_queued", userId, metadata: { jobId: job.id, url: rawUrl } });

    const accepted = NextResponse.json(payload, { status: 202 });
    applyRateLimitHeaders(accepted, rateGate.headers);
    setAnonymousIdentityCookie(accepted, identity);
    return accepted;
  }

  await recordOpsEvent({ route, event: "scan_started", userId, metadata: { url: rawUrl } });
  let report: AuditReport;
  try {
    report = await runAudit(rawUrl, userId);
    await saveScan(report);
    if (report.status === "FAILED") {
      // The site couldn't be audited, so it doesn't count
      await reservation.refund();
      usage = await getUsage(userId);
    }
  } catch (error) {
    await reservation.refund();
    throw error;
  }

  const payload = { scanId: report.scanId, status: report.status, usage };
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
    event: "scan_completed",
    userId,
    metadata: { scanId: report.scanId, status: report.status, score: report.overallScore },
  });
  applyRateLimitHeaders(response, rateGate.headers);
  setAnonymousIdentityCookie(response, identity);
  return response;
}
