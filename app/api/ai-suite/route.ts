import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { USER_COOKIE } from "@/lib/session";
import { consumeFeature, canUseFeature, resetIfNeeded } from "@/lib/usage";
import { generateAiSuite } from "@/lib/ai/engine";
import { getAiResult, getOrCreateUser, getScan, getUsage, saveAiResult, setUsage } from "@/lib/store";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as { scanId?: string };
  if (!body.scanId) {
    return NextResponse.json({ error: "scanId is required" }, { status: 400 });
  }

  const cookieUser = request.cookies.get(USER_COOKIE)?.value;
  const userId = cookieUser || randomUUID();
  const user = getOrCreateUser(userId);

  let usage = resetIfNeeded(getUsage(userId), user.plan);
  const permission = canUseFeature(usage, "ai");
  if (!permission.ok) {
    return NextResponse.json({ error: permission.reason, usage }, { status: 429 });
  }

  const existing = getAiResult(body.scanId);
  if (existing) {
    return NextResponse.json({ result: existing, cached: true, usage });
  }

  const scan = getScan(body.scanId);
  if (!scan) {
    return NextResponse.json({ error: "Scan not found" }, { status: 404 });
  }

  const result = await generateAiSuite(scan);
  saveAiResult(result);

  usage = consumeFeature(usage, "ai");
  setUsage(usage);

  return NextResponse.json({ result, usage, cached: false });
}
