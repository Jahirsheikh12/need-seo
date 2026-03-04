import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { USER_COOKIE } from "@/lib/session";
import { getScan, getOrCreateUser, saveShareToken } from "@/lib/store";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as { scanId?: string };
  if (!body.scanId) {
    return NextResponse.json({ error: "scanId is required" }, { status: 400 });
  }

  const cookieUser = request.cookies.get(USER_COOKIE)?.value;
  const userId = cookieUser || randomUUID();
  getOrCreateUser(userId);

  const scan = getScan(body.scanId);
  if (!scan) {
    return NextResponse.json({ error: "Scan not found" }, { status: 404 });
  }

  if (scan.userId !== userId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const share = saveShareToken(scan.scanId, userId);
  const response = NextResponse.json({ token: share.token, url: `/share/${share.token}` });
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
