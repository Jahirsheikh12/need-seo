import { NextRequest, NextResponse } from "next/server";
import { extractSubscriptionEvent, toWebhookAudit } from "@/lib/billing/dodo";
import { getDodoClient } from "@/lib/billing/dodo-client";
import { saveWebhookEvent, updateUserPlan, upsertSubscription } from "@/lib/store";

export async function POST(request: NextRequest) {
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
    const audit = toWebhookAudit(raw, signatureValid, eventType);
    await saveWebhookEvent({
      ...audit,
      processed: false,
      error: error instanceof Error ? error.message : "Invalid signature",
    });
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
  }

  const audit = toWebhookAudit(raw, signatureValid, eventType);

  try {
    const extracted = parsedEvent ? extractSubscriptionEvent(parsedEvent) : {};
    if (extracted.userId && extracted.plan) {
      await updateUserPlan(extracted.userId, extracted.plan);
    }

    if (extracted.subscription) {
      await upsertSubscription(extracted.subscription);
    }

    await saveWebhookEvent({ ...audit, processed: true });
    return NextResponse.json({ ok: true });
  } catch (error) {
    await saveWebhookEvent({
      ...audit,
      processed: false,
      error: error instanceof Error ? error.message : "Processing failed",
    });
    return NextResponse.json({ error: "Failed to process webhook" }, { status: 500 });
  }
}
