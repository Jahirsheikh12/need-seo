import { NextRequest, NextResponse } from "next/server";
import { runAudit } from "@/lib/seo/engine";
import { USER_COOKIE } from "@/lib/session";
import { consumeFeature, canUseFeature, resetIfNeeded } from "@/lib/usage";
import { getOrCreateUser, getUsage, saveScan, setUsage } from "@/lib/store";
import { randomUUID } from "node:crypto";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as { url?: string };
  const rawUrl = body.url?.trim();
  if (!rawUrl) {
    return NextResponse.json({ error: "URL is required" }, { status: 400 });
  }

  const cookieUser = request.cookies.get(USER_COOKIE)?.value;
  const userId = cookieUser || randomUUID();
  const user = getOrCreateUser(userId);

  let usage = resetIfNeeded(getUsage(userId), user.plan);
  const permission = canUseFeature(usage, "scan");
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

  const report = await runAudit(rawUrl, userId);
  saveScan(report);

  usage = consumeFeature(usage, "scan");
  setUsage(usage);

  const response = NextResponse.json({ scanId: report.scanId, status: report.status, usage });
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
