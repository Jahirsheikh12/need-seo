import { NextRequest, NextResponse } from "next/server";

type Bucket = { count: number; resetAt: number };

declare global {
  var __apiRateBuckets: Map<string, Bucket> | undefined;
}

const WINDOW_MS = 60_000;
const LIMIT = 60;

function buckets(): Map<string, Bucket> {
  if (!global.__apiRateBuckets) {
    global.__apiRateBuckets = new Map<string, Bucket>();
  }
  return global.__apiRateBuckets;
}

function getClientIp(request: NextRequest): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

function applySecurityHeaders(response: NextResponse): NextResponse {
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  response.headers.set(
    "Content-Security-Policy",
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data: https:",
      "connect-src 'self' https://www.googleapis.com",
      "object-src 'none'",
      "base-uri 'self'",
      "frame-ancestors 'none'",
    ].join("; "),
  );
  return response;
}

export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const isRateLimitedPath = ["/api/scan", "/api/bulk-scan", "/api/compare", "/api/ai-suite"].includes(path);
  const isProtectedPath = path === "/dashboard" || path.startsWith("/settings");

  if (isProtectedPath) {
    const hasAuthSession =
      request.cookies.has("better-auth.session_token") || request.cookies.has("__Secure-better-auth.session_token");
    if (!hasAuthSession) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = "/sign-in";
      redirectUrl.searchParams.set("next", `${path}${request.nextUrl.search}`);
      return applySecurityHeaders(NextResponse.redirect(redirectUrl));
    }
  }

  if (isRateLimitedPath) {
    const key = `${getClientIp(request)}:${path}`;
    const now = Date.now();
    const bucket = buckets().get(key);

    if (!bucket || bucket.resetAt < now) {
      buckets().set(key, { count: 1, resetAt: now + WINDOW_MS });
    } else if (bucket.count >= LIMIT) {
      const retryAfter = Math.ceil((bucket.resetAt - now) / 1000);
      const response = NextResponse.json(
        {
          error: "Too many requests, please retry shortly",
          retryAfter,
        },
        { status: 429 },
      );
      response.headers.set("Retry-After", String(retryAfter));
      return applySecurityHeaders(response);
    } else {
      bucket.count += 1;
      buckets().set(key, bucket);
    }
  }

  const response = NextResponse.next();
  return applySecurityHeaders(response);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
