import { NextRequest, NextResponse } from "next/server";
import { resolveRequestIdentity, setAnonymousIdentityCookie } from "@/lib/request-identity";
import { getScan, getOrCreateUser, saveShareToken } from "@/lib/store";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as { scanId?: string };
  if (!body.scanId) {
    return NextResponse.json({ error: "scanId is required" }, { status: 400 });
  }

  const identity = await resolveRequestIdentity(request);
  const userId = identity.userId;
  await getOrCreateUser(userId);

  const scan = await getScan(body.scanId);
  if (!scan) {
    return NextResponse.json({ error: "Scan not found" }, { status: 404 });
  }

  if (scan.userId !== userId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const share = await saveShareToken(scan.scanId, userId);
  const response = NextResponse.json({ token: share.token, url: `/share/${share.token}` });
  setAnonymousIdentityCookie(response, identity);
  return response;
}
