import { NextRequest, NextResponse } from "next/server";
import { runAudit } from "@/lib/seo/engine";
import { resolveRequestIdentity, setAnonymousIdentityCookie } from "@/lib/request-identity";
import { consumeFeature, canUseFeature, resetIfNeeded } from "@/lib/usage";
import { getOrCreateUser, getUsage, saveScan, setUsage } from "@/lib/store";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as { url?: string };
  const rawUrl = body.url?.trim();
  if (!rawUrl) {
    return NextResponse.json({ error: "URL is required" }, { status: 400 });
  }

  const identity = await resolveRequestIdentity(request);
  const userId = identity.userId;
  const user = await getOrCreateUser(userId);

  let usage = resetIfNeeded(await getUsage(userId), user.plan);
  const permission = canUseFeature(usage, "scan");
  if (!permission.ok) {
    const denied = NextResponse.json({ error: permission.reason, usage }, { status: 429 });
    setAnonymousIdentityCookie(denied, identity);
    return denied;
  }

  const report = await runAudit(rawUrl, userId);
  await saveScan(report);

  usage = consumeFeature(usage, "scan");
  await setUsage(usage);

  const response = NextResponse.json({ scanId: report.scanId, status: report.status, usage });
  setAnonymousIdentityCookie(response, identity);
  return response;
}
