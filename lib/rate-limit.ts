import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { now } from "@/lib/core/time";
import { countRequest, saveRateLimitEvent } from "@/lib/store";

export type RateLimitPolicy = {
  limit: number;
  windowMs: number;
  cooldownMs?: number;
};

export type RateLimitGate = {
  ok: boolean;
  headers: Record<string, string>;
};

export function clientIpFromRequest(request: NextRequest): string {
  const fromCf = request.headers.get("cf-connecting-ip");
  if (fromCf) return fromCf.trim();

  const fromRealIp = request.headers.get("x-real-ip");
  if (fromRealIp) return fromRealIp.trim();

  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() ?? "unknown";

  return "unknown";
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
  const key = buildKey(route, ip, userId);
  const { count, resetAt } = await countRequest(key, { ...policy, cooldownMs: policy.cooldownMs ?? policy.windowMs });

  const headers: Record<string, string> = {
    "X-RateLimit-Limit": String(policy.limit),
    "X-RateLimit-Remaining": String(Math.max(policy.limit - count, 0)),
    "X-RateLimit-Reset": String(Math.ceil(resetAt / 1000)),
  };
  if (count <= policy.limit) return { ok: true, headers };

  const timestamp = now();
  const retryAfterSeconds = Math.max(Math.ceil((resetAt - timestamp) / 1000), 1);
  // Once per cooldown: logging every refused request would let a flood fill the database
  if (count === policy.limit + 1) {
    await saveRateLimitEvent({
      id: randomUUID(),
      route,
      key,
      reason: "limit_exceeded",
      blocked: true,
      createdAt: timestamp,
      retryAfterSeconds,
      ip,
      userId,
      userAgent: request.headers.get("user-agent") ?? undefined,
    });
  }
  return { ok: false, headers: { ...headers, "Retry-After": String(retryAfterSeconds) } };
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
