import { NextRequest, NextResponse } from "next/server";
import { createAsyncJob } from "@/lib/async-jobs";
import { beginIdempotentRequest, commitIdempotentRequest } from "@/lib/idempotency";
import { recordOpsEvent } from "@/lib/observability";
import { applyRateLimitHeaders, createRateLimitExceededResponse, enforceRouteRateLimit } from "@/lib/rate-limit";
import { resolveRequestIdentity, setAnonymousIdentityCookie } from "@/lib/request-identity";
import { consumeFeature, canUseFeature, resetIfNeeded } from "@/lib/usage";
import { generateAiSuite } from "@/lib/ai/engine";
import { getAiResult, getOrCreateUser, getScan, getUsage, saveAiResult, saveAsyncJob, setUsage } from "@/lib/store";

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

  let usage = resetIfNeeded(await getUsage(userId), user.plan);
  const permission = canUseFeature(usage, "ai");
  if (!permission.ok) {
    await recordOpsEvent({ route, event: "usage_denied", level: "warn", userId, metadata: { reason: permission.reason } });
    const denied = NextResponse.json({ error: permission.reason, usage }, { status: 429 });
    applyRateLimitHeaders(denied, rateGate.headers);
    setAnonymousIdentityCookie(denied, identity);
    return denied;
  }

  const existing = await getAiResult(body.scanId);
  if (existing) {
    await recordOpsEvent({ route, event: "ai_suite_cache_hit", userId, metadata: { scanId: body.scanId } });
    const response = NextResponse.json({ result: existing, cached: true, usage });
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

  if (body.async === true) {
    usage = consumeFeature(usage, "ai");
    await setUsage(usage);

    const job = createAsyncJob({
      userId,
      type: "AI_SUITE",
      payload: { scanId: body.scanId },
    });
    await saveAsyncJob(job);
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
  const result = await generateAiSuite(scan, user.aiPreferences);
  await saveAiResult(result, userId);

  usage = consumeFeature(usage, "ai");
  await setUsage(usage);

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
