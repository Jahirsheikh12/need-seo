import { NextRequest, NextResponse } from "next/server";
import { createAsyncJob, enqueueAsyncJob } from "@/lib/async-jobs";
import type { AISuiteResult } from "@/lib/contracts";
import { beginIdempotentRequest, commitIdempotentRequest } from "@/lib/idempotency";
import { recordOpsEvent } from "@/lib/observability";
import { applyRateLimitHeaders, createRateLimitExceededResponse, enforceRouteRateLimit } from "@/lib/rate-limit";
import { resolveRequestIdentity, setAnonymousIdentityCookie } from "@/lib/request-identity";
import { AI_NOT_SET_UP, generateAiSuite } from "@/lib/ai/engine";
import { getAiResult, getOrCreateUser, getScan, getUsage, reserveUsage, saveAiResult } from "@/lib/store";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as { scanId?: string; async?: boolean };
  if (!body.scanId) {
    return NextResponse.json({ error: "scanId is required" }, { status: 400 });
  }

  const identity = await resolveRequestIdentity(request);
  const userId = identity.userId;
  const route = "/api/ai-suite";

  const idempotency = await beginIdempotentRequest({
    request,
    route,
    userId,
    payload: { scanId: body.scanId },
  });
  if (idempotency.conflictResponse) {
    setAnonymousIdentityCookie(idempotency.conflictResponse, identity);
    return idempotency.conflictResponse;
  }
  if (idempotency.replayResponse) {
    await recordOpsEvent({ route, event: "idempotency_replay", userId, metadata: { operation: "ai-suite" } });
    setAnonymousIdentityCookie(idempotency.replayResponse, identity);
    return idempotency.replayResponse;
  }

  const rateGate = await enforceRouteRateLimit({
    request,
    route,
    policy: { limit: 15, windowMs: 60_000, cooldownMs: 120_000 },
    userId: identity.shouldSetAnonymousCookie ? undefined : userId,
  });
  if (!rateGate.ok) {
    const denied = createRateLimitExceededResponse(route, rateGate.headers);
    setAnonymousIdentityCookie(denied, identity);
    return denied;
  }

  const user = await getOrCreateUser(userId);

  const existing = await getAiResult(body.scanId);
  // Scores from before the AI wrote fixes are made again
  if (existing?.fixes) {
    await recordOpsEvent({ route, event: "ai_suite_cache_hit", userId, metadata: { scanId: body.scanId } });
    const response = NextResponse.json({ result: existing, cached: true, usage: await getUsage(userId) });
    applyRateLimitHeaders(response, rateGate.headers);
    setAnonymousIdentityCookie(response, identity);
    return response;
  }

  const scan = await getScan(body.scanId);
  if (!scan) {
    await recordOpsEvent({ route, event: "ai_suite_scan_missing", level: "warn", userId, metadata: { scanId: body.scanId } });
    const notFound = NextResponse.json({ error: "Scan not found" }, { status: 404 });
    applyRateLimitHeaders(notFound, rateGate.headers);
    setAnonymousIdentityCookie(notFound, identity);
    return notFound;
  }

  const reservation = await reserveUsage(userId, "ai");
  const { usage } = reservation;
  if (!reservation.ok) {
    await recordOpsEvent({ route, event: "usage_denied", level: "warn", userId, metadata: { reason: reservation.reason } });
    const denied = NextResponse.json({ error: reservation.reason, usage }, { status: 429 });
    applyRateLimitHeaders(denied, rateGate.headers);
    setAnonymousIdentityCookie(denied, identity);
    return denied;
  }

  if (body.async === true) {
    const job = createAsyncJob({
      userId,
      type: "AI_SUITE",
      payload: { scanId: body.scanId },
    });
    await enqueueAsyncJob(job);
    await recordOpsEvent({
      route,
      event: "ai_suite_queued",
      userId,
      metadata: { jobId: job.id, scanId: body.scanId },
    });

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

    const accepted = NextResponse.json(payload, { status: 202 });
    applyRateLimitHeaders(accepted, rateGate.headers);
    setAnonymousIdentityCookie(accepted, identity);
    return accepted;
  }

  await recordOpsEvent({ route, event: "ai_suite_started", userId, metadata: { scanId: body.scanId } });
  let result: AISuiteResult;
  try {
    result = await generateAiSuite(scan, user.aiPreferences);
    await saveAiResult(result, userId);
  } catch (error) {
    await reservation.refund();
    const message = error instanceof Error ? error.message : "Unknown error";
    await recordOpsEvent({ route, event: "ai_suite_failed", level: "error", userId, metadata: { scanId: body.scanId, message } });
    const reason = message === AI_NOT_SET_UP ? message : "The AI didn't answer, so this didn't use a credit. Try again in a minute.";
    const failed = NextResponse.json({ error: reason }, { status: message === AI_NOT_SET_UP ? 503 : 502 });
    applyRateLimitHeaders(failed, rateGate.headers);
    setAnonymousIdentityCookie(failed, identity);
    return failed;
  }

  const payload = { result, usage, cached: false };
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
    event: "ai_suite_completed",
    userId,
    metadata: { scanId: body.scanId, model: result.model, visibility: result.aiVisibilityScore },
  });
  applyRateLimitHeaders(response, rateGate.headers);
  setAnonymousIdentityCookie(response, identity);
  return response;
}
