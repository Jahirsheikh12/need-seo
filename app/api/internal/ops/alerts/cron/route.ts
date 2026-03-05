import { NextRequest, NextResponse } from "next/server";
import { env } from "@/lib/env";
import { extractBearerOrHeaderToken } from "@/lib/internal-auth";
import { evaluateOpsHealth } from "@/lib/ops-health";
import { recordOpsEvent } from "@/lib/observability";
import { applyRateLimitHeaders, createRateLimitExceededResponse, enforceRouteRateLimit } from "@/lib/rate-limit";
import { listAsyncJobs, listRecentOpsEvents } from "@/lib/store";

const ALERT_COOLDOWN_MS = 30 * 60_000;

async function sendAlertWebhook(url: string, payload: Record<string, unknown>): Promise<void> {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Alert webhook failed with status ${response.status}`);
  }
}

export async function GET(request: NextRequest) {
  const route = "/api/internal/ops/alerts/cron";
  const rateGate = await enforceRouteRateLimit({
    request,
    route,
    policy: { limit: 20, windowMs: 60_000, cooldownMs: 60_000 },
  });
  if (!rateGate.ok) {
    return createRateLimitExceededResponse(route, rateGate.headers);
  }

  const secret = env.cronSecret ?? env.billingReconcileToken;
  if (!secret) {
    return applyRateLimitHeaders(
      NextResponse.json({ error: "CRON_SECRET or BILLING_RECONCILE_TOKEN is not configured." }, { status: 503 }),
      rateGate.headers,
    );
  }

  const token = extractBearerOrHeaderToken(request, "x-cron-secret");
  if (!token || token !== secret) {
    return applyRateLimitHeaders(NextResponse.json({ error: "Unauthorized" }, { status: 401 }), rateGate.headers);
  }

  const [events, jobs, recentAlertEvents] = await Promise.all([
    listRecentOpsEvents({ limit: 2000 }),
    listAsyncJobs(2000),
    listRecentOpsEvents({ route, limit: 100 }),
  ]);

  const snapshot = evaluateOpsHealth(events, jobs, env.opsWindowMinutes, {
    minEventsForAlert: env.opsMinEventsForAlert,
    errorRateThreshold: env.opsErrorRateThreshold,
    queueBacklogThreshold: env.opsQueueBacklogThreshold,
    failedJobsThreshold: env.opsFailedJobsThreshold,
  });

  if (snapshot.level === "healthy") {
    await recordOpsEvent({ route, event: "alert_skipped_healthy", metadata: { level: snapshot.level } });
    return applyRateLimitHeaders(
      NextResponse.json({ ok: true, sent: false, reason: "healthy", snapshot }),
      rateGate.headers,
    );
  }

  const cooldownCutoff = Date.now() - ALERT_COOLDOWN_MS;
  const hasRecentAlert = recentAlertEvents.some(
    (event) => event.event === "alert_sent" && event.createdAt >= cooldownCutoff,
  );
  if (hasRecentAlert) {
    await recordOpsEvent({ route, event: "alert_skipped_cooldown", level: "warn", metadata: { level: snapshot.level } });
    return applyRateLimitHeaders(
      NextResponse.json({ ok: true, sent: false, reason: "cooldown_active", snapshot }),
      rateGate.headers,
    );
  }

  if (!env.opsAlertWebhookUrl) {
    await recordOpsEvent({ route, event: "alert_webhook_missing", level: "warn", metadata: { level: snapshot.level } });
    return applyRateLimitHeaders(
      NextResponse.json({ ok: true, sent: false, reason: "webhook_not_configured", snapshot }),
      rateGate.headers,
    );
  }

  const payload = {
    source: "my-seo-platform",
    type: "ops_alert",
    level: snapshot.level,
    triggers: snapshot.triggers,
    snapshot,
    timestamp: Date.now(),
  };

  try {
    await sendAlertWebhook(env.opsAlertWebhookUrl, payload);
    await recordOpsEvent({
      route,
      event: "alert_sent",
      level: snapshot.level === "critical" ? "error" : "warn",
      metadata: { level: snapshot.level, triggers: snapshot.triggers },
    });
    return applyRateLimitHeaders(
      NextResponse.json({ ok: true, sent: true, snapshot }),
      rateGate.headers,
    );
  } catch (error) {
    await recordOpsEvent({
      route,
      event: "alert_send_failed",
      level: "error",
      metadata: { message: error instanceof Error ? error.message : "alert_send_failed" },
    });
    return applyRateLimitHeaders(
      NextResponse.json(
        { ok: false, sent: false, error: error instanceof Error ? error.message : "Failed to send alert" },
        { status: 502 },
      ),
      rateGate.headers,
    );
  }
}
