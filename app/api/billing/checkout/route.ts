import { NextRequest, NextResponse } from "next/server";
import type { PlanTier } from "@/lib/contracts";
import { env } from "@/lib/env";
import { beginIdempotentRequest, commitIdempotentRequest } from "@/lib/idempotency";
import { recordOpsEvent } from "@/lib/observability";
import { applyRateLimitHeaders, createRateLimitExceededResponse, enforceRouteRateLimit } from "@/lib/rate-limit";
import { resolveRequestIdentity, setAnonymousIdentityCookie } from "@/lib/request-identity";
import { getDodoClient } from "@/lib/billing/dodo-client";
import { liveBillingConfigErrors } from "@/lib/billing/live-config";
import { getOrCreateUser, updateUserPlan, upsertSubscription } from "@/lib/store";

const VALID_TIERS: PlanTier[] = ["PRO", "AI"];

function productIdForTier(tier: PlanTier): string | undefined {
  if (tier === "PRO") return env.dodoProProductId;
  if (tier === "AI") return env.dodoAiProductId;
  return undefined;
}

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as { tier?: PlanTier };
  if (!body.tier || !VALID_TIERS.includes(body.tier)) {
    return NextResponse.json({ error: "tier must be PRO or AI" }, { status: 400 });
  }

  const identity = await resolveRequestIdentity(request);
  if (!identity.isAuthenticated) {
    // A visitor's plan would be lost with their cookie
    return NextResponse.json({ error: "Create an account to choose a paid plan." }, { status: 401 });
  }
  const userId = identity.userId;
  const route = "/api/billing/checkout";

  const idempotency = await beginIdempotentRequest({
    request,
    route,
    userId,
    payload: { tier: body.tier },
  });
  if (idempotency.conflictResponse) {
    setAnonymousIdentityCookie(idempotency.conflictResponse, identity);
    return idempotency.conflictResponse;
  }
  if (idempotency.replayResponse) {
    await recordOpsEvent({ route, event: "idempotency_replay", userId, metadata: { operation: "billing-checkout" } });
    setAnonymousIdentityCookie(idempotency.replayResponse, identity);
    return idempotency.replayResponse;
  }

  const rateGate = await enforceRouteRateLimit({
    request,
    route,
    policy: { limit: 6, windowMs: 5 * 60_000, cooldownMs: 10 * 60_000 },
    userId: identity.shouldSetAnonymousCookie ? undefined : userId,
  });
  if (!rateGate.ok) {
    const denied = createRateLimitExceededResponse(route, rateGate.headers);
    setAnonymousIdentityCookie(denied, identity);
    return denied;
  }

  await getOrCreateUser(userId);
  await recordOpsEvent({ route, event: "checkout_started", userId, metadata: { tier: body.tier, mode: env.billingMode } });

  if (env.billingMode !== "mock" && env.billingMode !== "live") {
    const response = NextResponse.json(
      { error: `Unsupported BILLING_MODE '${env.billingMode}'. Use 'mock' or 'live'.` },
      { status: 500 },
    );
    applyRateLimitHeaders(response, rateGate.headers);
    return response;
  }

  if (env.billingMode === "mock") {
    // Plans follow subscriptions, so without one the next page load would undo the upgrade
    const timestamp = Date.now();
    await upsertSubscription({
      userId,
      provider: "dodo",
      customerId: `mock_${userId}`,
      subscriptionId: `mock_${userId}`,
      status: "active",
      plan: body.tier,
      currentPeriodStart: timestamp,
      currentPeriodEnd: timestamp + 30 * 24 * 60 * 60_000,
      updatedAt: timestamp,
    });
    await updateUserPlan(userId, body.tier);
    const responseBody = {
      ok: true,
      mode: "mock",
      message: `Plan upgraded to ${body.tier} in mock mode`,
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
    await recordOpsEvent({ route, event: "checkout_completed", userId, metadata: { tier: body.tier, mode: "mock" } });
    applyRateLimitHeaders(response, rateGate.headers);
    setAnonymousIdentityCookie(response, identity);

    return response;
  }

  const productId = productIdForTier(body.tier);
  if (!productId) {
    const response = NextResponse.json(
      { error: `Missing Dodo product mapping for ${body.tier}. Set DODO_${body.tier}_PRODUCT_ID.` },
      { status: 500 },
    );
    applyRateLimitHeaders(response, rateGate.headers);
    return response;
  }
  const configErrors = liveBillingConfigErrors({ requireProductIds: false });
  if (configErrors.length > 0) {
    const response = NextResponse.json(
      { error: "Live billing is misconfigured.", details: configErrors },
      { status: 503 },
    );
    applyRateLimitHeaders(response, rateGate.headers);
    return response;
  }

  try {
    const dodo = getDodoClient();
    const checkout = await dodo.checkoutSessions.create({
      product_cart: [{ product_id: productId, quantity: 1 }],
      return_url: `${env.appUrl}/settings/billing`,
      metadata: {
        userId,
        user_id: userId,
        requestedPlan: body.tier,
      },
    });

    if (!checkout.checkout_url) {
      const response = NextResponse.json(
        { error: "Dodo checkout session created but checkout_url is empty." },
        { status: 502 },
      );
      applyRateLimitHeaders(response, rateGate.headers);
      return response;
    }

    const response = NextResponse.json({
      ok: true,
      mode: "live",
      checkoutUrl: checkout.checkout_url,
      sessionId: checkout.session_id,
    });
    await commitIdempotentRequest({
      route,
      userId,
      key: idempotency.key,
      payloadHash: idempotency.payloadHash,
      statusCode: 200,
      responseBody: {
        ok: true,
        mode: "live",
        checkoutUrl: checkout.checkout_url,
        sessionId: checkout.session_id,
      },
    });
    await recordOpsEvent({
      route,
      event: "checkout_completed",
      userId,
      metadata: { tier: body.tier, mode: "live", sessionId: checkout.session_id },
    });
    applyRateLimitHeaders(response, rateGate.headers);
    setAnonymousIdentityCookie(response, identity);

    return response;
  } catch (error) {
    await recordOpsEvent({
      route,
      event: "checkout_failed",
      level: "error",
      userId,
      metadata: { tier: body.tier, message: error instanceof Error ? error.message : "checkout_failed" },
    });
    const response = NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to create Dodo checkout session",
      },
      { status: 502 },
    );
    applyRateLimitHeaders(response, rateGate.headers);
    return response;
  }
}
