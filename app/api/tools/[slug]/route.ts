import { NextRequest, NextResponse } from "next/server";
import { beginIdempotentRequest, commitIdempotentRequest } from "@/lib/idempotency";
import { recordOpsEvent } from "@/lib/observability";
import { applyRateLimitHeaders, createRateLimitExceededResponse, enforceRouteRateLimit } from "@/lib/rate-limit";
import { resolveRequestIdentity, setAnonymousIdentityCookie } from "@/lib/request-identity";
import { isUtilityToolSlug, runUtilityTool } from "@/lib/tool-engine";

type Payload = {
  primary?: string;
  secondary?: string;
};

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  if (!isUtilityToolSlug(slug)) {
    return NextResponse.json({ error: "Unsupported utility tool." }, { status: 404 });
  }

  const identity = await resolveRequestIdentity(request);
  const userId = identity.userId;
  const payload = (await request.json().catch(() => ({}))) as Payload;
  const route = `/api/tools/${slug}`;

  const idempotency = await beginIdempotentRequest({
    request,
    route,
    userId,
    payload,
  });
  if (idempotency.conflictResponse) {
    setAnonymousIdentityCookie(idempotency.conflictResponse, identity);
    return idempotency.conflictResponse;
  }
  if (idempotency.replayResponse) {
    await recordOpsEvent({ route, event: "idempotency_replay", userId, metadata: { operation: "tool", slug } });
    setAnonymousIdentityCookie(idempotency.replayResponse, identity);
    return idempotency.replayResponse;
  }

  const rateGate = await enforceRouteRateLimit({
    request,
    route,
    policy: { limit: 30, windowMs: 60_000, cooldownMs: 120_000 },
    userId: identity.shouldSetAnonymousCookie ? undefined : userId,
  });
  if (!rateGate.ok) {
    const denied = createRateLimitExceededResponse(route, rateGate.headers);
    setAnonymousIdentityCookie(denied, identity);
    return denied;
  }
  try {
    const result = runUtilityTool(slug, {
      primary: payload.primary ?? "",
      secondary: payload.secondary ?? "",
    });

    const responseBody = {
      slug,
      output: result.output,
      generatedAt: result.generatedAt,
    };

    await commitIdempotentRequest({
      route,
      userId,
      key: idempotency.key,
      payloadHash: idempotency.payloadHash,
      statusCode: 200,
      responseBody,
    });

    const response = NextResponse.json(responseBody);
    await recordOpsEvent({
      route,
      event: "tool_completed",
      userId,
      metadata: { slug, chars: responseBody.output.length },
    });

    applyRateLimitHeaders(response, rateGate.headers);
    setAnonymousIdentityCookie(response, identity);
    return response;
  } catch (error) {
    await recordOpsEvent({
      route,
      event: "tool_failed",
      level: "warn",
      userId,
      metadata: { slug, message: error instanceof Error ? error.message : "tool_generation_failed" },
    });
    const response = NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Tool generation failed.",
      },
      { status: 400 },
    );

    applyRateLimitHeaders(response, rateGate.headers);
    setAnonymousIdentityCookie(response, identity);
    return response;
  }
}
