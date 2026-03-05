import { NextRequest, NextResponse } from "next/server";
import { applyRateLimitHeaders, createRateLimitExceededResponse, enforceRouteRateLimit } from "@/lib/rate-limit";
import { resolveRequestIdentity, setAnonymousIdentityCookie } from "@/lib/request-identity";
import { isUtilityToolSlug, runUtilityTool } from "@/lib/tool-engine";

type Payload = {
  primary?: string;
  secondary?: string;
};

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  if (!isUtilityToolSlug(slug)) {
    return NextResponse.json({ error: "Unsupported utility tool." }, { status: 404 });
  }

  const identity = await resolveRequestIdentity(request);
  const userId = identity.userId;

  const rateGate = await enforceRouteRateLimit({
    request,
    route: `/api/tools/${slug}`,
    policy: { limit: 30, windowMs: 60_000, cooldownMs: 120_000 },
    userId: identity.shouldSetAnonymousCookie ? undefined : userId,
  });
  if (!rateGate.ok) {
    const denied = createRateLimitExceededResponse(`/api/tools/${slug}`, rateGate.headers);
    setAnonymousIdentityCookie(denied, identity);
    return denied;
  }

  const payload = (await request.json().catch(() => ({}))) as Payload;
  try {
    const result = runUtilityTool(slug, {
      primary: payload.primary ?? "",
      secondary: payload.secondary ?? "",
    });

    const response = NextResponse.json({
      slug,
      output: result.output,
      generatedAt: result.generatedAt,
    });

    applyRateLimitHeaders(response, rateGate.headers);
    setAnonymousIdentityCookie(response, identity);
    return response;
  } catch (error) {
    const response = NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Tool generation failed.",
      },
      { status: 400 },
    );

    applyRateLimitHeaders(response, rateGate.headers);
    setAnonymousIdentityCookie(response, identity);
    return response;
  }
}
