import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { USER_COOKIE } from "@/lib/session";
import { createReportExport } from "@/lib/exporter";
import { getScan, getOrCreateUser } from "@/lib/store";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as { scanId?: string; format?: "md" | "json" };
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

  const artifact = await createReportExport(scan, body.format ?? "md");
  const response = NextResponse.json({ exportId: artifact.id, downloadUrl: `/api/exports/${artifact.id}` });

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
