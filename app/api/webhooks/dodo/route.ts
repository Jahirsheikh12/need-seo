import { NextRequest, NextResponse } from "next/server";
import { env } from "@/lib/env";
import { mapPlanFromEvent, parseDodoPayload, toWebhookAudit } from "@/lib/billing/dodo";
import { saveWebhookEvent, updateUserPlan, upsertSubscription } from "@/lib/store";
import { verifyHmacSha256 } from "@/lib/security";

export async function POST(request: NextRequest) {
  const raw = await request.text();
  const signature = request.headers.get("x-dodo-signature");
  const signatureValid = env.dodoWebhookSecret
    ? verifyHmacSha256(raw, signature, env.dodoWebhookSecret)
    : true;

  const payload = parseDodoPayload(raw);
  const eventType = payload.type ?? "unknown";
  const audit = toWebhookAudit(raw, signatureValid, eventType);

  if (!signatureValid) {
    saveWebhookEvent({ ...audit, processed: false, error: "Invalid signature" });
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  try {
    const userId = payload.data?.metadata?.userId;
    const plan = mapPlanFromEvent(payload);

    if (userId) {
      updateUserPlan(userId, plan);
    }

    if (payload.data?.subscription_id && payload.data?.customer_id && userId) {
      upsertSubscription({
        userId,
        provider: "dodo",
        customerId: payload.data.customer_id,
        subscriptionId: payload.data.subscription_id,
        status: payload.data.status ?? "active",
        plan,
        currentPeriodStart: payload.data.current_period_start ?? Date.now(),
        currentPeriodEnd: payload.data.current_period_end ?? Date.now() + 30 * 24 * 60 * 60 * 1000,
        updatedAt: Date.now(),
      });
    }

    saveWebhookEvent({ ...audit, processed: true });
    return NextResponse.json({ ok: true });
  } catch (error) {
    saveWebhookEvent({
      ...audit,
      processed: false,
      error: error instanceof Error ? error.message : "Processing failed",
    });
    return NextResponse.json({ error: "Failed to process webhook" }, { status: 500 });
  }
}
