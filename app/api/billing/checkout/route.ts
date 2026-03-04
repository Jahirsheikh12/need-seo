import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import type { PlanTier } from "@/lib/contracts";
import { env } from "@/lib/env";
import { USER_COOKIE } from "@/lib/session";
import { getOrCreateUser, updateUserPlan } from "@/lib/store";

const VALID_TIERS: PlanTier[] = ["PRO", "AI"];

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as { tier?: PlanTier };
  if (!body.tier || !VALID_TIERS.includes(body.tier)) {
    return NextResponse.json({ error: "tier must be PRO or AI" }, { status: 400 });
  }

  const cookieUser = request.cookies.get(USER_COOKIE)?.value;
  const userId = cookieUser || randomUUID();
  getOrCreateUser(userId);

  if (env.billingMode === "mock") {
    updateUserPlan(userId, body.tier);
    const response = NextResponse.json({
      ok: true,
      mode: "mock",
      message: `Plan upgraded to ${body.tier} in mock mode`,
    });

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

  return NextResponse.json(
    {
      error:
        "Dodo checkout creation endpoint is not configured for live mode in this starter. Set BILLING_MODE=mock for development or wire live Dodo checkout API.",
    },
    { status: 501 },
  );
}
