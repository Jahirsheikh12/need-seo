import { NextRequest, NextResponse } from "next/server";
import type { PlanTier } from "@/lib/contracts";
import { env } from "@/lib/env";
import { resolveRequestIdentity, setAnonymousIdentityCookie } from "@/lib/request-identity";
import { getDodoClient } from "@/lib/billing/dodo-client";
import { getOrCreateUser, updateUserPlan } from "@/lib/store";

const VALID_TIERS: PlanTier[] = ["PRO", "AI"];

function productIdForTier(tier: PlanTier): string | undefined {
  if (tier === "PRO") return env.dodoProProductId;
  if (tier === "AI") return env.dodoAiProductId;
  return undefined;
}

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as { tier?: PlanTier };
  if (!body.tier || !VALID_TIERS.includes(body.tier)) {
    return NextResponse.json({ error: "tier must be PRO or AI" }, { status: 400 });
  }

  const identity = await resolveRequestIdentity(request);
  const userId = identity.userId;
  await getOrCreateUser(userId);

  if (env.billingMode === "mock") {
    await updateUserPlan(userId, body.tier);
    const response = NextResponse.json({
      ok: true,
      mode: "mock",
      message: `Plan upgraded to ${body.tier} in mock mode`,
    });
    setAnonymousIdentityCookie(response, identity);

    return response;
  }

  const productId = productIdForTier(body.tier);
  if (!productId) {
    return NextResponse.json(
      { error: `Missing Dodo product mapping for ${body.tier}. Set DODO_${body.tier}_PRODUCT_ID.` },
      { status: 500 },
    );
  }
  if (!env.dodoApiKey) {
    return NextResponse.json({ error: "DODO_PAYMENTS_API_KEY is required for live checkout mode." }, { status: 500 });
  }

  try {
    const dodo = getDodoClient();
    const checkout = await dodo.checkoutSessions.create({
      product_cart: [{ product_id: productId, quantity: 1 }],
      return_url: `${env.appUrl}/settings/billing`,
      metadata: {
        userId,
        user_id: userId,
        requestedPlan: body.tier,
      },
    });

    if (!checkout.checkout_url) {
      return NextResponse.json(
        { error: "Dodo checkout session created but checkout_url is empty." },
        { status: 502 },
      );
    }

    const response = NextResponse.json({
      ok: true,
      mode: "live",
      checkoutUrl: checkout.checkout_url,
      sessionId: checkout.session_id,
    });
    setAnonymousIdentityCookie(response, identity);

    return response;
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to create Dodo checkout session",
      },
      { status: 502 },
    );
  }
}
