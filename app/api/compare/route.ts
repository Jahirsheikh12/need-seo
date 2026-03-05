import { NextRequest, NextResponse } from "next/server";
import { PLAN_LIMITS } from "@/lib/plans";
import { applyRateLimitHeaders, createRateLimitExceededResponse, enforceRouteRateLimit } from "@/lib/rate-limit";
import { runAudit } from "@/lib/seo/engine";
import { resolveRequestIdentity, setAnonymousIdentityCookie } from "@/lib/request-identity";
import { getOrCreateUser, saveScan } from "@/lib/store";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as { urls?: string[] };
  const urls = (body.urls ?? []).map((url) => url.trim()).filter(Boolean);
  if (urls.length < 2) {
    return NextResponse.json({ error: "At least 2 URLs are required" }, { status: 400 });
  }

  const identity = await resolveRequestIdentity(request);
  const userId = identity.userId;

  const rateGate = await enforceRouteRateLimit({
    request,
    route: "/api/compare",
    policy: { limit: 10, windowMs: 60_000, cooldownMs: 120_000 },
    userId: identity.shouldSetAnonymousCookie ? undefined : userId,
  });
  if (!rateGate.ok) {
    const denied = createRateLimitExceededResponse("/api/compare", rateGate.headers);
    setAnonymousIdentityCookie(denied, identity);
    return denied;
  }

  const user = await getOrCreateUser(userId);
  const targetUrls = urls.slice(0, PLAN_LIMITS[user.plan].compareMaxUrls);

  const reports = await Promise.all(targetUrls.map((url) => runAudit(url, userId)));
  for (const report of reports) {
    await saveScan(report);
  }

  const sorted = [...reports].sort((a, b) => b.overallScore - a.overallScore);

  const response = NextResponse.json({
    winner: sorted[0]
      ? {
          scanId: sorted[0].scanId,
          url: sorted[0].normalizedUrl,
          score: sorted[0].overallScore,
        }
      : null,
    comparisons: reports.map((report) => ({
      scanId: report.scanId,
      url: report.normalizedUrl,
      score: report.overallScore,
      critical: report.summary.critical,
      warnings: report.summary.warnings,
    })),
  });

  applyRateLimitHeaders(response, rateGate.headers);
  setAnonymousIdentityCookie(response, identity);

  return response;
}
