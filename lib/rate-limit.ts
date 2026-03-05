import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { now } from "@/lib/core/time";
import { saveRateLimitEvent } from "@/lib/store";

type Bucket = {
  count: number;
  resetAt: number;
  blockedUntil?: number;
};

export type RateLimitPolicy = {
  limit: number;
  windowMs: number;
  cooldownMs?: number;
};

export type RateLimitGate = {
  ok: boolean;
  headers: Record<string, string>;
  response?: NextResponse;
};

declare global {
  var __routeRateLimitBuckets: Map<string, Bucket> | undefined;
}

function buckets(): Map<string, Bucket> {
  if (!global.__routeRateLimitBuckets) {
    global.__routeRateLimitBuckets = new Map<string, Bucket>();
  }
  return global.__routeRateLimitBuckets;
}

export function clientIpFromRequest(request: NextRequest): string {
  const fromCf = request.headers.get("cf-connecting-ip");
  if (fromCf) return fromCf.trim();

  const fromRealIp = request.headers.get("x-real-ip");
  if (fromRealIp) return fromRealIp.trim();

  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() ?? "unknown";

  return "unknown";
}

function userAgentFromRequest(request: NextRequest): string | undefined {
  return request.headers.get("user-agent") ?? undefined;
}

function buildKey(route: string, ip: string, userId?: string): string {
  return `${route}:${ip}:${userId ?? "anonymous"}`;
}

export async function enforceRouteRateLimit(params: {
  request: NextRequest;
  route: string;
  policy: RateLimitPolicy;
  userId?: string;
}): Promise<RateLimitGate> {
  const { request, route, policy, userId } = params;
  const ip = clientIpFromRequest(request);
  const userAgent = userAgentFromRequest(request);
  const key = buildKey(route, ip, userId);
  const cache = buckets();
  const timestamp = now();

  let bucket = cache.get(key);
  if (!bucket || bucket.resetAt <= timestamp) {
    bucket = { count: 0, resetAt: timestamp + policy.windowMs };
  }

  if (bucket.blockedUntil && bucket.blockedUntil > timestamp) {
    const retryAfter = Math.ceil((bucket.blockedUntil - timestamp) / 1000);
    await saveRateLimitEvent({
      id: randomUUID(),
      route,
      key,
      reason: "cooldown_active",
      blocked: true,
      createdAt: timestamp,
      retryAfterSeconds: retryAfter,
      ip,
      userId,
      userAgent,
    });

    cache.set(key, bucket);
    return {
      ok: false,
      headers: {
        "Retry-After": String(retryAfter),
        "X-RateLimit-Limit": String(policy.limit),
        "X-RateLimit-Remaining": "0",
        "X-RateLimit-Reset": String(Math.ceil(bucket.resetAt / 1000)),
      },
    };
  }

  bucket.count += 1;
  const remaining = Math.max(policy.limit - bucket.count, 0);
  cache.set(key, bucket);

  if (bucket.count > policy.limit) {
    const cooldownMs = policy.cooldownMs ?? policy.windowMs;
    bucket.blockedUntil = timestamp + cooldownMs;
    const retryAfter = Math.ceil(cooldownMs / 1000);
    cache.set(key, bucket);

    await saveRateLimitEvent({
      id: randomUUID(),
      route,
      key,
      reason: "limit_exceeded",
      blocked: true,
      createdAt: timestamp,
      retryAfterSeconds: retryAfter,
      ip,
      userId,
      userAgent,
    });

    return {
      ok: false,
      headers: {
        "Retry-After": String(retryAfter),
        "X-RateLimit-Limit": String(policy.limit),
        "X-RateLimit-Remaining": "0",
        "X-RateLimit-Reset": String(Math.ceil(bucket.resetAt / 1000)),
      },
    };
  }

  return {
    ok: true,
    headers: {
      "X-RateLimit-Limit": String(policy.limit),
      "X-RateLimit-Remaining": String(remaining),
      "X-RateLimit-Reset": String(Math.ceil(bucket.resetAt / 1000)),
    },
  };
}

export function applyRateLimitHeaders(response: NextResponse, headers: Record<string, string>): NextResponse {
  for (const [key, value] of Object.entries(headers)) {
    response.headers.set(key, value);
  }
  return response;
}

export function createRateLimitExceededResponse(
  route: string,
  headers: Record<string, string>,
): NextResponse {
  const response = NextResponse.json(
    {
      error: "Too many requests. Please retry shortly.",
      route,
    },
    { status: 429 },
  );
  return applyRateLimitHeaders(response, headers);
}
