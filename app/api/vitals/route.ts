import { NextRequest, NextResponse } from "next/server";
import { createRateLimitExceededResponse, enforceRouteRateLimit } from "@/lib/rate-limit";
import { fetchPsiMetrics } from "@/lib/seo/psi";
import { normalizeUrl } from "@/lib/url";

export async function GET(request: NextRequest) {
  const url = request.nextUrl.searchParams.get("url");
  if (!url) {
    return NextResponse.json({ error: "url is required" }, { status: 400 });
  }

  const route = "/api/vitals";
  const rateGate = await enforceRouteRateLimit({
    request,
    route,
    policy: { limit: 20, windowMs: 60_000, cooldownMs: 120_000 },
  });
  if (!rateGate.ok) return createRateLimitExceededResponse(route, rateGate.headers);

  try {
    const normalized = normalizeUrl(url);
    const metrics = await fetchPsiMetrics(normalized);
    return NextResponse.json({ url: normalized, metrics });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to fetch vitals" },
      { status: 500 },
    );
  }
}
