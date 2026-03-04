import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { PLAN_LIMITS } from "@/lib/plans";
import { runAudit } from "@/lib/seo/engine";
import { USER_COOKIE } from "@/lib/session";
import { getOrCreateUser, saveScan } from "@/lib/store";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as { urls?: string[] };
  const urls = (body.urls ?? []).map((url) => url.trim()).filter(Boolean);
  if (urls.length < 2) {
    return NextResponse.json({ error: "At least 2 URLs are required" }, { status: 400 });
  }

  const cookieUser = request.cookies.get(USER_COOKIE)?.value;
  const userId = cookieUser || randomUUID();
  const user = getOrCreateUser(userId);
  const targetUrls = urls.slice(0, PLAN_LIMITS[user.plan].compareMaxUrls);

  const reports = await Promise.all(targetUrls.map((url) => runAudit(url, userId)));
  for (const report of reports) {
    saveScan(report);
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

  if (!cookieUser) {
    response.cookies.set(USER_COOKIE, userId, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
    });
  }

  return response;
}
