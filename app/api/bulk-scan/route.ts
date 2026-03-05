import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { PLAN_LIMITS } from "@/lib/plans";
import { applyRateLimitHeaders, createRateLimitExceededResponse, enforceRouteRateLimit } from "@/lib/rate-limit";
import { runAudit } from "@/lib/seo/engine";
import { resolveRequestIdentity, setAnonymousIdentityCookie } from "@/lib/request-identity";
import { consumeFeature, canUseFeature, resetIfNeeded } from "@/lib/usage";
import { getOrCreateUser, getUsage, saveBulkJob, saveScan, setUsage } from "@/lib/store";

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

  const jobId = randomUUID();
  const settled = await Promise.allSettled(targetUrls.map((url) => runAudit(url, userId)));
  const reports = settled
    .filter((result): result is PromiseFulfilledResult<Awaited<ReturnType<typeof runAudit>>> => result.status === "fulfilled")
    .map((result) => result.value);
  const failedUrls = settled
    .map((result, index) => ({ result, url: targetUrls[index] }))
    .filter((item) => item.result.status === "rejected")
    .map((item) => item.url);

  for (const report of reports) {
    await saveScan(report);
  }

  const bulkStatus = failedUrls.length === 0 ? "COMPLETED" : reports.length > 0 ? "PARTIAL" : "FAILED";
  await saveBulkJob({
    id: jobId,
    userId,
    urls: targetUrls,
    scanIds: reports.map((report) => report.scanId),
    status: bulkStatus,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    summary: {
      total: targetUrls.length,
      completed: reports.length,
      failed: failedUrls.length,
      partial: reports.filter((report) => report.status === "PARTIAL").length,
    },
  });

  usage = consumeFeature(usage, "bulk");
  await setUsage(usage);

  const response = NextResponse.json({
    jobId,
    status: bulkStatus,
    failedUrls,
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
