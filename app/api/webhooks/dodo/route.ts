import { NextRequest, NextResponse } from "next/server";
import { reconcileUserEntitlement } from "@/lib/billing/reconciliation";
import { extractSubscriptionEvent, getWebhookEventId, toWebhookAudit } from "@/lib/billing/dodo";
import { getDodoClient } from "@/lib/billing/dodo-client";
import { applyRateLimitHeaders, createRateLimitExceededResponse, enforceRouteRateLimit } from "@/lib/rate-limit";
import { getWebhookEventById, saveWebhookEvent, updateUserPlan, upsertSubscription } from "@/lib/store";

export async function POST(request: NextRequest) {
  const rateGate = await enforceRouteRateLimit({
    request,
    route: "/api/webhooks/dodo",
    policy: { limit: 180, windowMs: 60_000, cooldownMs: 120_000 },
  });
  if (!rateGate.ok) {
    return createRateLimitExceededResponse("/api/webhooks/dodo", rateGate.headers);
  }

  const raw = await request.text();
  const headers = Object.fromEntries(request.headers.entries());

  let signatureValid = true;
  let eventType = "unknown";
  let parsedEvent: { type: string; data?: unknown } | null = null;

  try {
    const dodo = getDodoClient();
    const event = dodo.webhooks.unwrap(raw, { headers });
    parsedEvent = event;
    eventType = event.type;
  } catch (error) {
    signatureValid = false;
    const eventId = getWebhookEventId(raw, parsedEvent);
    const audit = toWebhookAudit(raw, signatureValid, eventType, eventId);
    await saveWebhookEvent({
      ...audit,
      processed: false,
      error: error instanceof Error ? error.message : "Invalid signature",
    });
    return applyRateLimitHeaders(
      NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 }),
      rateGate.headers,
    );
  }

  const eventId = getWebhookEventId(raw, parsedEvent);
  const existing = await getWebhookEventById(eventId);
  if (existing?.processed) {
    return applyRateLimitHeaders(NextResponse.json({ ok: true, deduplicated: true }), rateGate.headers);
  }

  const audit = toWebhookAudit(raw, signatureValid, eventType, eventId);

  try {
    const extracted = parsedEvent ? extractSubscriptionEvent(parsedEvent) : {};
    if (extracted.userId && extracted.plan) {
      await updateUserPlan(extracted.userId, extracted.plan);
    }

    if (extracted.subscription) {
      await upsertSubscription(extracted.subscription);
    }

    if (extracted.userId) {
      await reconcileUserEntitlement(extracted.userId);
    }

    await saveWebhookEvent({ ...audit, processed: true });
    return applyRateLimitHeaders(NextResponse.json({ ok: true }), rateGate.headers);
  } catch (error) {
    await saveWebhookEvent({
      ...audit,
      processed: false,
      error: error instanceof Error ? error.message : "Processing failed",
    });
    return applyRateLimitHeaders(
      NextResponse.json({ error: "Failed to process webhook" }, { status: 500 }),
      rateGate.headers,
    );
  }
}
