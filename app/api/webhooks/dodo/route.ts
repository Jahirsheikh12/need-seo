import { NextRequest, NextResponse } from "next/server";
import { reconcileUserEntitlement } from "@/lib/billing/reconciliation";
import { extractSubscriptionEvent, getWebhookEventId, toWebhookAudit } from "@/lib/billing/dodo";
import { getDodoClient } from "@/lib/billing/dodo-client";
import { liveBillingConfigErrors } from "@/lib/billing/live-config";
import { env } from "@/lib/env";
import { recordOpsEvent } from "@/lib/observability";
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

  if (env.billingMode !== "live") {
    await recordOpsEvent({
      route: "/api/webhooks/dodo",
      event: "webhook_ignored_non_live_mode",
      level: "warn",
      metadata: { billingMode: env.billingMode },
    });
    return applyRateLimitHeaders(
      NextResponse.json({
        ok: true,
        ignored: true,
        reason: "BILLING_MODE is not live.",
      }),
      rateGate.headers,
    );
  }

  const configErrors = liveBillingConfigErrors({ requireWebhookKey: true });
  if (configErrors.length > 0) {
    await recordOpsEvent({
      route: "/api/webhooks/dodo",
      event: "webhook_live_config_invalid",
      level: "error",
      metadata: { errors: configErrors },
    });
    return applyRateLimitHeaders(
      NextResponse.json({ error: "Live billing is misconfigured.", details: configErrors }, { status: 503 }),
      rateGate.headers,
    );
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
    await recordOpsEvent({
      route: "/api/webhooks/dodo",
      event: "webhook_received",
      metadata: { eventType },
    });
  } catch (error) {
    signatureValid = false;
    const eventId = getWebhookEventId(raw, parsedEvent);
    const audit = toWebhookAudit(raw, signatureValid, eventType, eventId);
    await saveWebhookEvent({
      ...audit,
      processed: false,
      error: error instanceof Error ? error.message : "Invalid signature",
    });
    await recordOpsEvent({
      route: "/api/webhooks/dodo",
      event: "webhook_signature_invalid",
      level: "warn",
      metadata: { message: error instanceof Error ? error.message : "Invalid signature" },
    });
    return applyRateLimitHeaders(
      NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 }),
      rateGate.headers,
    );
  }

  const eventId = getWebhookEventId(raw, parsedEvent);
  const existing = await getWebhookEventById(eventId);
  if (existing?.processed) {
    await recordOpsEvent({
      route: "/api/webhooks/dodo",
      event: "webhook_deduplicated",
      metadata: { eventId },
    });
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
    await recordOpsEvent({
      route: "/api/webhooks/dodo",
      event: "webhook_processed",
      metadata: { eventType, eventId, userId: extracted.userId },
    });
    return applyRateLimitHeaders(NextResponse.json({ ok: true }), rateGate.headers);
  } catch (error) {
    await saveWebhookEvent({
      ...audit,
      processed: false,
      error: error instanceof Error ? error.message : "Processing failed",
    });
    await recordOpsEvent({
      route: "/api/webhooks/dodo",
      event: "webhook_processing_failed",
      level: "error",
      metadata: { eventType, eventId, message: error instanceof Error ? error.message : "Processing failed" },
    });
    return applyRateLimitHeaders(
      NextResponse.json({ error: "Failed to process webhook" }, { status: 500 }),
      rateGate.headers,
    );
  }
}
