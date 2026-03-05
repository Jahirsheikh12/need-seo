import { NextRequest, NextResponse } from "next/server";
import { applyRateLimitHeaders, createRateLimitExceededResponse, enforceRouteRateLimit } from "@/lib/rate-limit";
import { resolveRequestIdentity, setAnonymousIdentityCookie } from "@/lib/request-identity";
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

  const rateGate = await enforceRouteRateLimit({
    request,
    route: "/api/ai-suite",
    policy: { limit: 15, windowMs: 60_000, cooldownMs: 120_000 },
    userId: identity.shouldSetAnonymousCookie ? undefined : userId,
  });
  if (!rateGate.ok) {
    const denied = createRateLimitExceededResponse("/api/ai-suite", rateGate.headers);
    setAnonymousIdentityCookie(denied, identity);
    return denied;
  }

  const user = await getOrCreateUser(userId);

  let usage = resetIfNeeded(await getUsage(userId), user.plan);
  const permission = canUseFeature(usage, "ai");
  if (!permission.ok) {
    const denied = NextResponse.json({ error: permission.reason, usage }, { status: 429 });
    applyRateLimitHeaders(denied, rateGate.headers);
    setAnonymousIdentityCookie(denied, identity);
    return denied;
  }

  const existing = await getAiResult(body.scanId);
  if (existing) {
    const response = NextResponse.json({ result: existing, cached: true, usage });
    applyRateLimitHeaders(response, rateGate.headers);
    setAnonymousIdentityCookie(response, identity);
    return response;
  }

  const scan = await getScan(body.scanId);
  if (!scan) {
    const notFound = NextResponse.json({ error: "Scan not found" }, { status: 404 });
    applyRateLimitHeaders(notFound, rateGate.headers);
    setAnonymousIdentityCookie(notFound, identity);
    return notFound;
  }

  const result = await generateAiSuite(scan);
  await saveAiResult(result, userId);

  usage = consumeFeature(usage, "ai");
  await setUsage(usage);

  const response = NextResponse.json({ result, usage, cached: false });
  applyRateLimitHeaders(response, rateGate.headers);
  setAnonymousIdentityCookie(response, identity);
  return response;
}
