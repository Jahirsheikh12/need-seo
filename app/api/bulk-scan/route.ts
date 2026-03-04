import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { PLAN_LIMITS } from "@/lib/plans";
import { runAudit } from "@/lib/seo/engine";
import { USER_COOKIE } from "@/lib/session";
import { consumeFeature, canUseFeature, resetIfNeeded } from "@/lib/usage";
import { getOrCreateUser, getUsage, saveScan, setUsage } from "@/lib/store";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as { urls?: string[] };
  const urls = (body.urls ?? []).map((url) => url.trim()).filter(Boolean);
  if (!urls.length) {
    return NextResponse.json({ error: "At least one URL is required" }, { status: 400 });
  }

  const cookieUser = request.cookies.get(USER_COOKIE)?.value;
  const userId = cookieUser || randomUUID();
  const user = getOrCreateUser(userId);
  const maxUrls = PLAN_LIMITS[user.plan].bulkMaxUrls;
  const targetUrls = urls.slice(0, maxUrls);

  let usage = resetIfNeeded(getUsage(userId), user.plan);
  const permission = canUseFeature(usage, "bulk");
  if (!permission.ok) {
    const denied = NextResponse.json({ error: permission.reason, usage }, { status: 429 });
    if (!cookieUser) {
      denied.cookies.set(USER_COOKIE, userId, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
      });
    }
    return denied;
  }

  const reports = await Promise.all(targetUrls.map((url) => runAudit(url, userId)));
  for (const report of reports) {
    saveScan(report);
  }

  usage = consumeFeature(usage, "bulk");
  setUsage(usage);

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
