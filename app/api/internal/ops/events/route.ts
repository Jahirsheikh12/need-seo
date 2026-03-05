import { NextRequest, NextResponse } from "next/server";
import { env } from "@/lib/env";
import { applyRateLimitHeaders, createRateLimitExceededResponse, enforceRouteRateLimit } from "@/lib/rate-limit";
import { listRecentOpsEvents } from "@/lib/store";

function requestToken(request: NextRequest): string | undefined {
  const headerValue = request.headers.get("x-reconcile-token") ?? request.headers.get("authorization") ?? "";
  if (!headerValue) return undefined;
  if (headerValue.toLowerCase().startsWith("bearer ")) {
    return headerValue.slice(7).trim() || undefined;
  }
  return headerValue.trim() || undefined;
}

export async function GET(request: NextRequest) {
  const rateGate = await enforceRouteRateLimit({
    request,
    route: "/api/internal/ops/events",
    policy: { limit: 30, windowMs: 60_000, cooldownMs: 60_000 },
  });
  if (!rateGate.ok) {
    return createRateLimitExceededResponse("/api/internal/ops/events", rateGate.headers);
  }

  if (!env.billingReconcileToken) {
    return applyRateLimitHeaders(
      NextResponse.json({ error: "BILLING_RECONCILE_TOKEN is not configured." }, { status: 503 }),
      rateGate.headers,
    );
  }

  const token = requestToken(request);
  if (!token || token !== env.billingReconcileToken) {
    return applyRateLimitHeaders(NextResponse.json({ error: "Unauthorized" }, { status: 401 }), rateGate.headers);
  }

  const limitParam = Number.parseInt(request.nextUrl.searchParams.get("limit") ?? "100", 10);
  const route = request.nextUrl.searchParams.get("route") ?? undefined;
  const levelRaw = request.nextUrl.searchParams.get("level") ?? undefined;
  const level = levelRaw === "info" || levelRaw === "warn" || levelRaw === "error" ? levelRaw : undefined;
  const limit = Number.isFinite(limitParam) ? limitParam : 100;

  const events = await listRecentOpsEvents({ route, level, limit });
  return applyRateLimitHeaders(
    NextResponse.json({
      ok: true,
      count: events.length,
      events,
    }),
    rateGate.headers,
  );
}
