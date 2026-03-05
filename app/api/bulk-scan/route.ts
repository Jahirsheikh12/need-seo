import { NextRequest, NextResponse } from "next/server";
import { PLAN_LIMITS } from "@/lib/plans";
import { applyRateLimitHeaders, createRateLimitExceededResponse, enforceRouteRateLimit } from "@/lib/rate-limit";
import { runAudit } from "@/lib/seo/engine";
import { resolveRequestIdentity, setAnonymousIdentityCookie } from "@/lib/request-identity";
import { consumeFeature, canUseFeature, resetIfNeeded } from "@/lib/usage";
import { getOrCreateUser, getUsage, saveScan, setUsage } from "@/lib/store";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as { urls?: string[] };
  const urls = (body.urls ?? []).map((url) => url.trim()).filter(Boolean);
  if (!urls.length) {
    return NextResponse.json({ error: "At least one URL is required" }, { status: 400 });
  }

  const identity = await resolveRequestIdentity(request);
  const userId = identity.userId;

  const rateGate = await enforceRouteRateLimit({
    request,
    route: "/api/bulk-scan",
    policy: { limit: 8, windowMs: 60_000, cooldownMs: 180_000 },
    userId: identity.shouldSetAnonymousCookie ? undefined : userId,
  });
  if (!rateGate.ok) {
    const denied = createRateLimitExceededResponse("/api/bulk-scan", rateGate.headers);
    setAnonymousIdentityCookie(denied, identity);
    return denied;
  }

  const user = await getOrCreateUser(userId);
  const maxUrls = PLAN_LIMITS[user.plan].bulkMaxUrls;
  const targetUrls = urls.slice(0, maxUrls);

  let usage = resetIfNeeded(await getUsage(userId), user.plan);
  const permission = canUseFeature(usage, "bulk");
  if (!permission.ok) {
    const denied = NextResponse.json({ error: permission.reason, usage }, { status: 429 });
    setAnonymousIdentityCookie(denied, identity);
    return denied;
  }

  const reports = await Promise.all(targetUrls.map((url) => runAudit(url, userId)));
  for (const report of reports) {
    await saveScan(report);
  }

  usage = consumeFeature(usage, "bulk");
  await setUsage(usage);

  const response = NextResponse.json({
    reports: reports.map((report) => ({
      scanId: report.scanId,
      url: report.normalizedUrl,
      overallScore: report.overallScore,
      status: report.status,
      summary: report.summary,
    })),
    usage,
  });

  applyRateLimitHeaders(response, rateGate.headers);
  setAnonymousIdentityCookie(response, identity);

  return response;
}
