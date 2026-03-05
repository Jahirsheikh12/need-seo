import { NextRequest, NextResponse } from "next/server";
import { resolveRequestIdentity } from "@/lib/request-identity";
import { consumeFeature, canUseFeature, resetIfNeeded } from "@/lib/usage";
import { generateAiSuite } from "@/lib/ai/engine";
import { getAiResult, getOrCreateUser, getScan, getUsage, saveAiResult, setUsage } from "@/lib/store";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as { scanId?: string };
  if (!body.scanId) {
    return NextResponse.json({ error: "scanId is required" }, { status: 400 });
  }

  const identity = await resolveRequestIdentity(request);
  const userId = identity.userId;
  const user = await getOrCreateUser(userId);

  let usage = resetIfNeeded(await getUsage(userId), user.plan);
  const permission = canUseFeature(usage, "ai");
  if (!permission.ok) {
    return NextResponse.json({ error: permission.reason, usage }, { status: 429 });
  }

  const existing = await getAiResult(body.scanId);
  if (existing) {
    return NextResponse.json({ result: existing, cached: true, usage });
  }

  const scan = await getScan(body.scanId);
  if (!scan) {
    return NextResponse.json({ error: "Scan not found" }, { status: 404 });
  }

  const result = await generateAiSuite(scan);
  await saveAiResult(result, userId);

  usage = consumeFeature(usage, "ai");
  await setUsage(usage);

  return NextResponse.json({ result, usage, cached: false });
}
