import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { PLAN_LIMITS } from "@/lib/plans";
import { applyRateLimitHeaders, createRateLimitExceededResponse, enforceRouteRateLimit } from "@/lib/rate-limit";
import { runAudit } from "@/lib/seo/engine";
import { resolveRequestIdentity, setAnonymousIdentityCookie } from "@/lib/request-identity";
import { getOrCreateUser, saveCompareJob, saveScan } from "@/lib/store";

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

  const jobId = randomUUID();
  const settled = await Promise.allSettled(targetUrls.map((url) => runAudit(url, userId)));
  const reports = settled
    .filter((result): result is PromiseFulfilledResult<Awaited<ReturnType<typeof runAudit>>> => result.status === "fulfilled")
    .map((result) => result.value);
  const failedUrls = settled
    .map((result, index) => ({ result, url: targetUrls[index] }))
    .filter((item) => item.result.status === "rejected")
    .map((item) => item.url);

  if (reports.length < 2) {
    await saveCompareJob({
      id: jobId,
      userId,
      urls: targetUrls,
      scanIds: reports.map((report) => report.scanId),
      status: "FAILED",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });

    const failed = NextResponse.json(
      {
        error: "Unable to compare because fewer than 2 URLs were successfully scanned.",
        jobId,
        failedUrls,
      },
      { status: 422 },
    );
    applyRateLimitHeaders(failed, rateGate.headers);
    setAnonymousIdentityCookie(failed, identity);
    return failed;
  }

  for (const report of reports) {
    await saveScan(report);
  }

  const sorted = [...reports].sort((a, b) => b.overallScore - a.overallScore);
  const compareStatus = failedUrls.length === 0 ? "COMPLETED" : "PARTIAL";

  await saveCompareJob({
    id: jobId,
    userId,
    urls: targetUrls,
    scanIds: reports.map((report) => report.scanId),
    status: compareStatus,
    winnerScanId: sorted[0]?.scanId,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  });

  const response = NextResponse.json({
    jobId,
    status: compareStatus,
    failedUrls,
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
